param([switch]$SkipEditor)
$ErrorActionPreference='Stop'
if(![Environment]::Is64BitOperatingSystem -or ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64')){throw 'Windows x64 required'}
$previousTools=$env:ORDERC_TOOLS
$cc=Join-Path $PSScriptRoot 'build/orderc.exe'
$examples=Join-Path $PSScriptRoot 'examples'
$work=Join-Path ([IO.Path]::GetTempPath()) ('OrderSmoke-'+[guid]::NewGuid())
New-Item -ItemType Directory $work|Out-Null
function Invoke-Checked([string]$tool){
    & $tool @args
    if($LASTEXITCODE -ne 0){throw "$tool $args failed with $LASTEXITCODE"}
}
function Test-Program([string]$file,[int]$expected=0,[int]$subsystem=3){
    $data=[IO.File]::ReadAllBytes((Join-Path $work $file))
    $p=[BitConverter]::ToInt32($data,60)
    if([BitConverter]::ToUInt32($data,$p) -ne 17744 -or [BitConverter]::ToUInt16($data,$p+4) -ne 34404 -or [BitConverter]::ToUInt16($data,$p+24) -ne 523){throw "$file is not AMD64 PE32+"}
    if([BitConverter]::ToUInt16($data,$p+92) -ne $subsystem){throw "Wrong subsystem in $file"}
    $info=New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName=Join-Path $work $file
    $info.WorkingDirectory=$work
    $info.UseShellExecute=$false
    $proc=[Diagnostics.Process]::Start($info)
    if(!$proc.WaitForExit(20000)){$proc.Kill();throw "Timeout in $file"}
    if($proc.ExitCode -ne $expected){throw "$file exit $($proc.ExitCode), expected $expected"}
    Write-Host "PASS AMD64 $file exit $expected"
}
Push-Location $work
try{
    Write-Host "Test files retained in $work"
    if((Get-FileHash $cc -Algorithm SHA256).Hash -ne '6A7B82D8200299A88C0219B5E3524D05D8126E97234A7B57D674BF91AEB7E7C9'){throw 'Unexpected compiler digest'}
    if((& $cc --version) -ne 'orderc 0.10.12 Alpha' -or $LASTEXITCODE){throw 'Unexpected compiler version'}
    Invoke-Checked $cc --help
    if(!$env:ORDERC_TOOLS -and !$env:VCToolsInstallDir){
        $finder=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft Visual Studio\Installer\vswhere.exe'
        if(Test-Path $finder){
            $vs=& $finder -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
            if($vs){
                $version=(Get-Content "$vs\VC\Auxiliary\Build\Microsoft.VCToolsVersion.default.txt" -Raw).Trim()
                $env:ORDERC_TOOLS="$vs\VC\Tools\MSVC\$version\bin\Hostx64\x64"
            }
        }
    }
    $tools=$env:ORDERC_TOOLS
    if(!$tools -and $env:VCToolsInstallDir){$tools=Join-Path $env:VCToolsInstallDir 'bin\Hostx64\x64'}
    if(!$tools -or !(Test-Path "$tools\ml64.exe") -or !(Test-Path "$tools\link.exe")){throw 'Open an x64 Native Tools prompt or set ORDERC_TOOLS'}
    Write-Host 'PASS assembler and linker discovery'
    Invoke-Checked $cc "$examples\first.ord" -o basic.exe
    Test-Program basic.exe
    Set-Content gui.ord 'extern "kernel32.dll"{void* GetConsoleWindow();unsigned int GetConsoleCP();} int main(){return GetConsoleWindow()==nullptr && GetConsoleCP()==0u ? 73 : 1;}' -Encoding ascii
    Invoke-Checked $cc gui.ord --subsystem windows -o gui.exe
    Test-Program gui.exe 73 2
    Invoke-Checked $cc "$examples\arrays.ord" -o arrays.exe
    Test-Program arrays.exe 42
    Set-Content ownership.ord 'int[][] grid(int n,int m){int a[n][m]{};a[1][2]=42;return a;} int main(){auto& matrix=grid(2,3);auto& row=matrix[1];int copy[]=row;row[2]++;return copy[2]==42?matrix[1][2]:1;}' -Encoding ascii
    Invoke-Checked $cc ownership.ord -o ownership.exe
    Test-Program ownership.exe 43
    Invoke-Checked $cc -c "$examples\alpha\provider.ord" -o provider.obj
    Invoke-Checked $cc -c --use provider.obj "$examples\alpha\consumer.ord" -o consumer.obj
    Invoke-Checked $cc consumer.obj provider.obj -o units.exe
    Test-Program units.exe
    Invoke-Checked $cc -lib provider.obj -o provider.lib
    Invoke-Checked $cc consumer.obj provider.lib -o archive.exe
    Test-Program archive.exe
    Invoke-Checked $cc -dll "$examples\systems\bridge.ord" -o bridge.dll
    Invoke-Checked $cc "$examples\systems\consume.ord" -o consume.exe
    Test-Program consume.exe
    $code=Get-Command code.cmd -ErrorAction SilentlyContinue
    if(!$SkipEditor -and $code){
        $ext=Join-Path $work 'extensions'
        New-Item -ItemType Directory $ext|Out-Null
        Copy-Item "$PSScriptRoot\editor\order" "$ext\order-local.order-language-0.10.12" -Recurse
        $list=& $code.Source --user-data-dir "$work\profile" --extensions-dir $ext --list-extensions --show-versions
        if($LASTEXITCODE -or $list -notcontains 'order-local.order-language@0.10.12'){throw 'Extension discovery failed'}
        Write-Host 'PASS VS Code isolated extension discovery'
    }else{Write-Host 'SKIP VS Code discovery (disabled or code.cmd absent)'}
    Write-Host 'PASS compiler smoke tests'
}finally{Pop-Location;$env:ORDERC_TOOLS=$previousTools}

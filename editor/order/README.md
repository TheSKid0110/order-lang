# Order for VS Code

This extension is [MIT licensed](LICENSE.txt).

Copy the order folder into %USERPROFILE%\.vscode\extensions as order-local.order-language-0.10.14. Reload the window and open an .ord or .ordh file. Select Order from the language picker if necessary. The extension provides highlighting, comments, bracket matching and automatic pairs. Run the compiler in the terminal.

The included smoke-test.ps1 uses a temporary profile and extension directory when code.cmd is on PATH. It checks the installed extension ID and version without changing your regular profile. Use -SkipEditor to omit this step. Open an example yourself to verify colors, comment toggling and matching brackets.

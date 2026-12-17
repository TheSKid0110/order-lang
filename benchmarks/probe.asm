option casemap:none
EXTERN stack_minimum:QWORD
.code
StackPointer PROC
    mov rax, rsp
    ret
StackPointer ENDP
SampleStack PROC
    cmp rsp, qword ptr [stack_minimum]
    jae above_minimum
    mov qword ptr [stack_minimum], rsp
above_minimum:
    ret
SampleStack ENDP
END

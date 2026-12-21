# Windows x64 leaf caller. Generate a 128 x 64 RGBA8 texture.
.text
.global frame
frame:
 push %rbx
 sub $32,%rsp
 call XGameRuntimeInitialize
 test %eax,%eax
 jne fail
 mov $32768,%ecx
 xor %edx,%edx
 call XMemAlloc
 test %rax,%rax
 je fail
 mov %rax,%rbx
 mov %rax,%rdx
 mov $8192,%ecx
 mov $0xff480000,%eax
pixels:
 mov %eax,(%rdx)
 add $4,%rdx
 add $2,%eax
 dec %ecx
 jne pixels
 mov %rbx,%rcx
 call SubmitFrame
 mov %rbx,%rcx
 xor %edx,%edx
 call XMemFree
 call XGameRuntimeUninitialize
 xor %eax,%eax
 jmp done
fail:
 mov $1,%eax
done:
 add $32,%rsp
 pop %rbx
 ret

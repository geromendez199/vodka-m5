"""Build a deterministic PE32+ from frame.s with RIP-relative IAT calls."""
import base64, pathlib, struct, subprocess, tempfile
root = pathlib.Path(__file__).resolve().parent
libs = {'xmem.dll':['XMemAlloc','XMemFree','XMemAllocDefault','XMemFreeDefault','XMemIsToolsMemAvailable'],
        'xgameruntime.dll':['XGameRuntimeInitialize','XGameRuntimeUninitialize','XUserGetId','XUserFindUserById','XUserGetState'],
        'kernel32.dll':['GetProcessHeap','HeapAlloc','HeapFree','QueryPerformanceFrequency'],
        'lab.dll':['SubmitFrame']}
idata = bytearray(20*(len(libs)+1))
source = (root/'frame.s').read_text()
# PE-only check of the retail memory profile and temporary allocation.
source = source.replace(' mov $32768,%ecx', ''' call clock_test
 test %eax,%eax
 je fail
 call XMemIsToolsMemAvailable
 test %eax,%eax
 jne fail
 mov $64,%ecx
 xor %edx,%edx
 call XMemAllocDefault
 test %rax,%rax
 je fail
 mov %rax,%rbx
 mov %rax,%rdx
 mov $1,%ecx
 call XUserGetId
 test %eax,%eax
 jne fail
 mov (%rbx),%rcx
 mov %rbx,%rdx
 call XUserFindUserById
 test %eax,%eax
 jne fail
 mov (%rbx),%rcx
 mov %rbx,%rdx
 call XUserGetState
 test %eax,%eax
 jne fail
 mov %rbx,%rcx
 xor %edx,%edx
 call XMemFreeDefault
 mov $32768,%ecx''')
source += '''
clock_test:
 push %rbx
 sub $32,%rsp
 call GetProcessHeap
 mov %rax,%rcx
 mov $8,%edx
 mov $8,%r8d
 call HeapAlloc
 mov %rax,%rbx
 mov %rax,%rcx
 call QueryPerformanceFrequency
 mov %rbx,%r8
 mov $1,%ecx
 xor %edx,%edx
 call HeapFree
 add $32,%rsp
 pop %rbx
 ret
'''
def append(blob, alignment=1):
    idata.extend(bytes(-len(idata)%alignment))
    pos = len(idata)
    idata.extend(blob)
    return pos
for index,(dll,names) in enumerate(libs.items()):
    name = append(dll.encode()+b'\0')
    refs = [12288+append(b'\0\0'+s.encode()+b'\0',2) for s in names]
    table = struct.pack('<'+'Q'*(len(names)+1),*refs,0)
    lookup = append(table,8)
    iat = append(table,8)
    struct.pack_into('<5I',idata,20*index,12288+lookup,0,0,12288+name,12288+iat)
    for n,s in enumerate(names):
        source = source.replace(' call '+s+'\n',f' .byte 0xff,0x15\n .long {8192+iat+8*n}-(.-frame)-4\n')
with tempfile.TemporaryDirectory() as tmp:
    path = pathlib.Path(tmp)
    (path/'imports').write_bytes(idata)
    source += '\n.section .idata$2,"aw"\n.incbin "imports"\n'
    subprocess.run(['as','--64','-o','a.o'],input=source.encode(),cwd=path,check=True)
    for cmd in ['objcopy -O pe-x86-64 a.o a.obj',
                'ld -m i386pep --no-insert-timestamp --entry frame --subsystem console -s -o frame.exe a.obj']:
        subprocess.run(cmd.split(),cwd=path,check=True)
    exe = (path/'frame.exe').read_bytes()
    text = base64.b64encode(exe).decode()
    (root/'frame-pe.mjs').write_text(f'export default Uint8Array.from(atob("{text}"),c=>c.charCodeAt(0));\n')

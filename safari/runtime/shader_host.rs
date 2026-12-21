// Thin adapter around three unchanged Rust parsers from larp-shader.
#![allow(dead_code, unused_imports)]
#[path="../../crates/larp-shader/src/gfx10/mod.rs"]
mod gfx10;
#[path="../../crates/larp-shader/src/dxbc.rs"]
mod dxbc;
#[path="../../crates/larp-shader/src/dxil.rs"]
mod dxil;

use gfx10::{Encoding, Fields, Operand};
use std::cell::RefCell;
use std::fmt::Write;

// Match the variants used by the parsers without linking the Windows host.
#[derive(Debug)]
pub enum ShaderError {
    NotDxbc,
    Malformed(&'static str),
    Isa {offset:usize,reason:&'static str},
}

fn inspect(data:&[u8])->Result<String,ShaderError>{
    let container=dxbc::Container::parse(data)?;
    let part=container.part(dxbc::FourCC::DXIL).ok_or(ShaderError::Malformed("missing DXIL"))?;
    let dx=dxil::DxilProgram::parse(part.data)?;
    let extra=dx.xbox_extras();
    let tags=container.parts.iter().map(|p|p.fourcc.to_string()).collect::<Vec<_>>().join(" ");
    Ok(format!("{:?} · SM {}.{} · {} bytes LLVM\n{}\nXDAT={} · xbop={}",
        dx.kind,dx.shader_model.0,dx.shader_model.1,dx.bitcode.len(),tags,extra.xdat,extra.xbop))
}

fn reg(op:Operand)->Result<usize,&'static str>{
    match op {
        Operand::Vector{reg: r @ 0..=15,dwords:1}=>Ok(r as usize),
        _=>Err("Registro fuera del perfil")
    }
}
fn value(op:Operand,defined:&[bool;16])->Result<String,&'static str>{
    match op {
        Operand::Const(c @ 128..=192)=>Ok(format!("{}u",c-128)),
        Operand::Literal(v)=>Ok(format!("{v}u")),
        _=>{
            let r=reg(op)?;
            if !defined[r] {return Err("Lectura sin inicializar")}
            Ok(format!("v{r}"))
        }
    }
}

// Lab ABI: one invocation per pixel. V0..3 hold RGBA8 as four u32s.
// This is a bounded lowering of integer ALU blocks, not a DXIL compiler.
fn lower(data:&[u8])->Result<String,&'static str>{
    if !(12..=256).contains(&data.len()){return Err("Longitud inválida")}
    let instructions=gfx10::decode(data).map_err(|_|"Código GFX10 inválido")?;
    let mut defined=[false;16];
    let mut asm=String::new();
    let mut wgsl=String::from("fn shade(rgba: vec4u) -> vec4u {\n");
    for i in 0..4 {
        writeln!(wgsl,"  var v{i} = rgba[{i}];").unwrap();
        defined[i]=true;
    }
    let mut exported=false;
    let mut offset=0;
    for inst in instructions {
        if inst.offset!=offset {return Err("Flujo no lineal")}
        offset+=inst.words.len()*4;
        let name=inst.name().ok_or("Opcode desconocido")?;
        writeln!(asm,"{:04x}  {}",inst.offset,inst.text(false)).unwrap();
        if exported {
            if inst.words==[0xbf810000] && offset==data.len(){
                return Ok(format!("{asm}---\n{wgsl}}}"));
            }
            return Err("Se esperaba fin de programa");
        }
        match inst.fields(false) {
            Fields::Valu(v) if matches!(inst.encoding, Encoding::Vop1|Encoding::Vop2)
                && v.sdwa.is_none() && v.dpp.is_none() && v.carry.is_none() => {
                let dst=reg(v.dst.ok_or("Sin destino")?)?;
                let args=v.src.iter().map(|&s|value(s,&defined)).collect::<Result<Vec<_>,_>>()?;
                let expr=match (name,args.as_slice()){
                    ("v_mov_b32",[a])=>a.clone(),
                    ("v_add_nc_u32",[a,b])=>format!("{a} + {b}"),
                    ("v_sub_nc_u32",[a,b])=>format!("{a} - {b}"),
                    ("v_subrev_nc_u32",[a,b])=>format!("{b} - {a}"),
                    ("v_min_u32",[a,b])=>format!("min({a}, {b})"),
                    ("v_max_u32",[a,b])=>format!("max({a}, {b})"),
                    ("v_and_b32",[a,b])=>format!("{a} & {b}"),
                    ("v_or_b32",[a,b])=>format!("{a} | {b}"),
                    ("v_xor_b32",[a,b])=>format!("{a} ^ {b}"),
                    ("v_lshrrev_b32",[a,b])=>format!("{b} >> ({a} & 31u)"),
                    ("v_lshlrev_b32",[a,b])=>format!("{b} << ({a} & 31u)"),
                    _=>return Err("Operación no admitida")
                };
                let decl=if defined[dst]{""}else{"var "};
                writeln!(wgsl,"  {decl}v{dst} = {expr};").unwrap();
                defined[dst]=true;
            }
            Fields::Exp{target:0,src,compr:false,done:true,..}=>{
                let rgba=src.into_iter().map(|s|value(s.ok_or("Canal ausente")?,&defined))
                    .collect::<Result<Vec<_>,_>>()?.join(", ");
                writeln!(wgsl,"  return vec4u({rgba});").unwrap();
                exported=true;
            }
            _=>return Err("Solo se admite ALU entera y exportación MRT0")
        }
    }
    Err("Falta exportación o fin de programa")
}

fn process(mode:u32, data:&[u8])->Result<String,String>{
    match mode {
        0=>lower(data).map_err(String::from),
        1=>inspect(data).map_err(|e|format!("{e:?}")),
        _=>Err("Modo inválido".into())
    }
}

thread_local! {
    static INPUT:RefCell<Vec<u8>>=const {RefCell::new(Vec::new())};
    static OUTPUT:RefCell<String>=const {RefCell::new(String::new())};
}
#[unsafe(no_mangle)]
pub extern "C" fn reserve(n:usize)->*mut u8 {
    INPUT.with_borrow_mut(|buf|{
        buf.clear();
        if !(1..=4*1024*1024).contains(&n){return std::ptr::null_mut()}
        buf.resize(n,0);
        buf.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn run(mode:u32)->i32 {
    let result=INPUT.with_borrow(|data|process(mode,data));
    OUTPUT.with_borrow_mut(|out|{
        let (sign,text)=match result {Ok(s)=>(1,s),Err(e)=>(-1,e)};
        *out=text;
        sign*out.len() as i32
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn output()->*const u8 {OUTPUT.with_borrow(|s|s.as_ptr())}

#[cfg(not(target_arch="wasm32"))]
fn main(){
    let mode=std::env::args().nth(1).unwrap().parse().unwrap();
    for path in std::env::args().skip(2){
        let bytes=std::fs::read(path).unwrap();
        print!("{}\0",process(mode,&bytes).unwrap());
    }
}

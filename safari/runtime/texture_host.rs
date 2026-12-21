// Keep the production layout code shared with the native runtime.
#[allow(dead_code)]
#[path = "../../crates/larp-formats/src/texture.rs"]
mod texture;

use std::cell::RefCell;
use texture::{Dimension, Swizzle, Texture, TextureDesc, Layout};

struct Buffers {
    layout: Layout,
    tiled: Vec<u8>,
    row: Vec<u8>,
}

thread_local! {
    static STATE: RefCell<Option<Buffers>> = const { RefCell::new(None) };
}

// A single instance processes one texture at a time. Buffer addresses stay
// valid until configure is called again. No caller-supplied pointers.
#[unsafe(no_mangle)]
pub extern "C" fn configure(w: u32, h: u32, levels: u32, mode: u32) -> usize {
    STATE.with_borrow_mut(|state| {
        *state = None;
        if !(1..=1024).contains(&w) || !(1..=1024).contains(&h)
            || levels == 0 || levels > 32 - w.max(h).leading_zeros()
            || !matches!(mode, 0 | 1 | 2 | 5 | 6 | 9 | 10)
        {
            return 0;
        }
        let Ok(mut tex) = Texture::new(&TextureDesc {
            dimension: Dimension::Tex2d, width: w, height: h,
            depth_or_array: 1, mips: levels, format: 28, samples: 1,
            swizzle: Swizzle(mode),
        }) else { return 0 };
        let layout = tex.planes.remove(0).layout;
        if !layout.addressable() || layout.size > 8*1024*1024 { return 0; }
        let size = layout.size as usize;
        *state = Some(Buffers {
            layout, tiled: vec![0;size], row: vec![0;(w*h*4) as usize],
        });
        size
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn tiled_ptr() -> *mut u8 {
    STATE.with_borrow_mut(|s| s.as_mut().map_or(std::ptr::null_mut(),|b| b.tiled.as_mut_ptr()))
}

#[unsafe(no_mangle)]
pub extern "C" fn row_ptr() -> *mut u8 {
    STATE.with_borrow_mut(|s| s.as_mut().map_or(std::ptr::null_mut(),|b| b.row.as_mut_ptr()))
}

#[unsafe(no_mangle)]
pub extern "C" fn convert(level: u32, to_tiled: u32) -> usize {
    STATE.with_borrow_mut(|s| {
        let Some(b) = s else { return 0 };
        let Some(m) = b.layout.mips.get(level as usize) else { return 0 };
        let pitch = m.width as usize * 4;
        let len = pitch * m.height as usize;
        let result = match to_tiled {
            1 => b.layout.tile(&mut b.tiled, level, 0, &b.row[..len], pitch, len),
            0 => b.layout.detile(&b.tiled, level, 0, &mut b.row[..len], pitch, len),
            _ => return 0,
        };
        if result.is_ok() { len } else { 0 }
    })
}

#[cfg(not(target_arch="wasm32"))]
fn main() {
    use std::io::{Read, Write};
    let args: Vec<u32> = std::env::args().skip(1).map(|a| a.parse().unwrap()).collect();
    let [w,h,n,mode] = args[..] else { panic!("width height levels swizzle") };
    assert_ne!(configure(w,h,n,mode),0);
    let mut input = std::io::stdin().lock();
    for level in 0..n {
        let len = ((w>>level).max(1)*(h>>level).max(1)*4) as usize;
        STATE.with_borrow_mut(|s| input.read_exact(&mut s.as_mut().unwrap().row[..len]).unwrap());
        assert_eq!(convert(level,1),len);
    }
    assert_eq!(input.read(&mut [0]).unwrap(),0);
    STATE.with_borrow(|s| std::io::stdout().write_all(&s.as_ref().unwrap().tiled).unwrap());
}

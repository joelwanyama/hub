use adblock::{engine::Engine, lists::{FilterSet, ParseOptions}, request::Request};
use std::sync::{Mutex, OnceLock};
use jni::{JNIEnv, objects::{JClass, JString}, sys::jboolean};

static ENGINE: OnceLock<Mutex<Engine>> = OnceLock::new();
fn build(text: String) -> Engine {
    let mut filters = FilterSet::new(false);
    filters.add_filter_list(text, ParseOptions::default());
    Engine::new_with_filter_set(filters)
}
fn matches(engine: &Engine, url: &str, origin: &str, method: &str) -> bool {
    match Request::new(url, origin, "other", method) {
        Ok(r) => { let result=engine.check_network_request(&r); result.filter.is_some() && (result.exception.is_none() || result.important) },
        Err(_) => false,
    }
}
#[no_mangle]
pub extern "system" fn Java_com_hub_staging_HubAdblock_nativeInitialize(mut env: JNIEnv, _class: JClass, path: JString) -> jboolean {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let path: String=match env.get_string(&path){Ok(v)=>v.into(),Err(_)=>return 0};
        let text=match std::fs::read_to_string(path){Ok(v) if v.len()<=8_000_000=>v,_=>return 0};
        if ENGINE.get().is_some() { return 1; }
        if ENGINE.set(Mutex::new(build(text))).is_ok(){1}else{0}
    })).unwrap_or(0)
}
#[no_mangle]
pub extern "system" fn Java_com_hub_staging_HubAdblock_nativeBlocks(mut env: JNIEnv, _class: JClass, url: JString, origin: JString, method: JString) -> jboolean {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let u: String=match env.get_string(&url){Ok(v)=>v.into(),Err(_)=>return 0};
        let o: String=match env.get_string(&origin){Ok(v)=>v.into(),Err(_)=>return 0};
        let m: String=match env.get_string(&method){Ok(v)=>v.into(),Err(_)=>return 0};
        match ENGINE.get().and_then(|e|e.lock().ok()) {Some(engine) if matches(&engine,&u,&o,&m.to_ascii_lowercase())=>1,_=>0}
    })).unwrap_or(0)
}
#[cfg(test)] mod tests { use super::*;
 #[test] fn filters_and_exceptions(){let e=build("||ads.example^\n@@||ads.example/allowed^\n".into());assert!(matches(&e,"https://ads.example/ad.js","https://site.example/","get"));assert!(!matches(&e,"https://ads.example/allowed","https://site.example/","get"));assert!(!matches(&e,"https://video.example/movie.m3u8","https://site.example/","get"));}
}

#include <napi.h>
#include "memory_protection.h"

Napi::Value Init(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    int result = memory_protection_init();
    return Napi::Number::New(env, result);
}

Napi::Value Protect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 2) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    if (!info[0].IsBuffer() || !info[1].IsNumber()) {
        Napi::TypeError::New(env, "Wrong arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    Napi::Buffer<uint8_t> buffer = info[0].As<Napi::Buffer<uint8_t>>();
    size_t size = info[1].As<Napi::Number>().Uint32Value();

    int result = memory_protection_protect(buffer.Data(), size);
    return Napi::Number::New(env, result);
}

Napi::Value Unprotect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    if (!info[0].IsBuffer()) {
        Napi::TypeError::New(env, "Wrong arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    Napi::Buffer<uint8_t> buffer = info[0].As<Napi::Buffer<uint8_t>>();
    int result = memory_protection_unprotect(buffer.Data());
    return Napi::Number::New(env, result);
}

Napi::Value ZeroizeAll(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    memory_protection_zeroize_all();
    return env.Null();
}

Napi::Value IsActive(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    int result = memory_protection_is_active();
    return Napi::Boolean::New(env, result != 0);
}

Napi::Object InitModule(Napi::Env env, Napi::Object exports) {
    exports.Set("init", Napi::Function::New(env, Init));
    exports.Set("protect", Napi::Function::New(env, Protect));
    exports.Set("unprotect", Napi::Function::New(env, Unprotect));
    exports.Set("zeroizeAll", Napi::Function::New(env, ZeroizeAll));
    exports.Set("isActive", Napi::Function::New(env, IsActive));
    return exports;
}

NODE_API_MODULE(memory_protection, InitModule) 
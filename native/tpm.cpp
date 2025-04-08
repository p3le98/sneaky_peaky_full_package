#include <tss2/tss2_esys.h>
#include <tss2/tss2_tpm2_types.h>
#include <node.h>
#include <node_buffer.h>
#include <v8.h>
#include <nan.h>

using namespace v8;

class TPMModule : public Nan::ObjectWrap {
public:
    static void Init(Local<Object> exports) {
        Local<FunctionTemplate> tpl = Nan::New<FunctionTemplate>(New);
        tpl->SetClassName(Nan::New("TPMModule").ToLocalChecked());
        tpl->InstanceTemplate()->SetInternalFieldCount(1);

        Nan::SetPrototypeMethod(tpl, "initialize", Initialize);
        Nan::SetPrototypeMethod(tpl, "createPersistentKey", CreatePersistentKey);
        Nan::SetPrototypeMethod(tpl, "readPublic", ReadPublic);
        Nan::SetPrototypeMethod(tpl, "createAttestation", CreateAttestation);
        Nan::SetPrototypeMethod(tpl, "signAttestation", SignAttestation);
        Nan::SetPrototypeMethod(tpl, "verifyAttestation", VerifyAttestation);
        Nan::SetPrototypeMethod(tpl, "encrypt", Encrypt);
        Nan::SetPrototypeMethod(tpl, "decrypt", Decrypt);

        constructor.Reset(tpl->GetFunction());
        exports->Set(Nan::New("TPMModule").ToLocalChecked(), tpl->GetFunction());
    }

private:
    explicit TPMModule() : ctx(nullptr) {}
    ~TPMModule() {
        if (ctx) {
            Esys_Finalize(&ctx);
        }
    }

    static void New(const Nan::FunctionCallbackInfo<Value>& info) {
        if (info.IsConstructCall()) {
            TPMModule* obj = new TPMModule();
            obj->Wrap(info.This());
            info.GetReturnValue().Set(info.This());
        }
    }

    static void Initialize(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        TSS2_RC rc = Esys_Initialize(&obj->ctx, NULL, NULL);
        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to initialize TPM context");
            return;
        }

        info.GetReturnValue().Set(Nan::New<External>(obj->ctx));
    }

    static void CreatePersistentKey(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 3) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_PERSISTENT handle = info[0]->Uint32Value();
        TPM2_ALG_ID keyType = static_cast<TPM2_ALG_ID>(info[1]->Uint32Value());
        uint32_t keyBits = info[2]->Uint32Value();

        TPM2B_PUBLIC publicTemplate = {
            .publicArea = {
                .type = keyType,
                .nameAlg = TPM2_ALG_SHA256,
                .objectAttributes = TPMA_OBJECT_FIXEDTPM | TPMA_OBJECT_FIXEDPARENT,
                .parameters.rsaDetail = {
                    .symmetric = {.algorithm = TPM2_ALG_NULL},
                    .scheme = {.scheme = TPM2_ALG_NULL},
                    .keyBits = keyBits,
                    .exponent = 0
                }
            }
        };

        TSS2_RC rc = Esys_CreatePersistent(
            obj->ctx,
            handle,
            TPM2_ALG_RSA,
            &publicTemplate,
            NULL
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to create persistent key");
            return;
        }
    }

    static void ReadPublic(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 1) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_PUBLIC* publicArea;
        TPM2B_NAME* name;
        TPM2B_NAME* qualifiedName;

        TSS2_RC rc = Esys_ReadPublic(
            obj->ctx,
            handle,
            NULL,
            &publicArea,
            &name,
            &qualifiedName
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to read public key");
            return;
        }

        Local<Object> result = Nan::New<Object>();
        result->Set(Nan::New("publicArea").ToLocalChecked(), 
            Nan::CopyBuffer(
                reinterpret_cast<char*>(&publicArea->publicArea),
                sizeof(publicArea->publicArea)
            ).ToLocalChecked());

        info.GetReturnValue().Set(result);
    }

    static void CreateAttestation(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 2) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_DATA* qualifyingData = reinterpret_cast<TPM2B_DATA*>(
            node::Buffer::Data(info[1]->ToObject()));

        TPM2B_ATTEST* attest;
        TPMT_SIGNATURE* signature;

        TSS2_RC rc = Esys_Certify(
            obj->ctx,
            handle,
            handle,
            NULL,
            qualifyingData,
            NULL,
            &attest,
            &signature
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to create attestation");
            return;
        }

        Local<Object> result = Nan::New<Object>();
        result->Set(Nan::New("attest").ToLocalChecked(),
            Nan::CopyBuffer(
                reinterpret_cast<char*>(attest->attestationData),
                attest->size
            ).ToLocalChecked());

        info.GetReturnValue().Set(result);
    }

    static void SignAttestation(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 2) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_DIGEST* digest = reinterpret_cast<TPM2B_DIGEST*>(
            node::Buffer::Data(info[1]->ToObject()));

        TPMT_SIGNATURE* signature;

        TSS2_RC rc = Esys_Sign(
            obj->ctx,
            handle,
            NULL,
            digest,
            NULL,
            &signature
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to sign attestation");
            return;
        }

        info.GetReturnValue().Set(Nan::CopyBuffer(
            reinterpret_cast<char*>(signature->signature.rsassa.sig.buffer),
            signature->signature.rsassa.sig.size
        ).ToLocalChecked());
    }

    static void VerifyAttestation(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 3) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_ATTEST* attest = reinterpret_cast<TPM2B_ATTEST*>(
            node::Buffer::Data(info[1]->ToObject()));
        TPMT_SIGNATURE* signature = reinterpret_cast<TPMT_SIGNATURE*>(
            node::Buffer::Data(info[2]->ToObject()));

        TSS2_RC rc = Esys_VerifySignature(
            obj->ctx,
            handle,
            NULL,
            attest,
            signature,
            NULL
        );

        info.GetReturnValue().Set(Nan::New(rc == TSS2_RC_SUCCESS));
    }

    static void Encrypt(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 2) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_PUBLIC_KEY_RSA* message = reinterpret_cast<TPM2B_PUBLIC_KEY_RSA*>(
            node::Buffer::Data(info[1]->ToObject()));

        TPM2B_PUBLIC_KEY_RSA* outData;

        TSS2_RC rc = Esys_RSA_Encrypt(
            obj->ctx,
            handle,
            NULL,
            message,
            NULL,
            &outData
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to encrypt data");
            return;
        }

        info.GetReturnValue().Set(Nan::CopyBuffer(
            reinterpret_cast<char*>(outData->buffer),
            outData->size
        ).ToLocalChecked());
    }

    static void Decrypt(const Nan::FunctionCallbackInfo<Value>& info) {
        TPMModule* obj = Nan::ObjectWrap::Unwrap<TPMModule>(info.Holder());
        
        if (info.Length() < 2) {
            Nan::ThrowError("Wrong number of arguments");
            return;
        }

        TPMI_DH_OBJECT handle = info[0]->Uint32Value();
        TPM2B_PUBLIC_KEY_RSA* cipherText = reinterpret_cast<TPM2B_PUBLIC_KEY_RSA*>(
            node::Buffer::Data(info[1]->ToObject()));

        TPM2B_PUBLIC_KEY_RSA* outData;

        TSS2_RC rc = Esys_RSA_Decrypt(
            obj->ctx,
            handle,
            NULL,
            cipherText,
            NULL,
            &outData
        );

        if (rc != TSS2_RC_SUCCESS) {
            Nan::ThrowError("Failed to decrypt data");
            return;
        }

        info.GetReturnValue().Set(Nan::CopyBuffer(
            reinterpret_cast<char*>(outData->buffer),
            outData->size
        ).ToLocalChecked());
    }

    static Nan::Persistent<Function> constructor;
    ESYS_CONTEXT* ctx;
};

Nan::Persistent<Function> TPMModule::constructor;

NODE_MODULE(tpm, TPMModule::Init) 
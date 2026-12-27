//! `#[derive(Describe)]` adds a list of field names and types to a struct.

// region: derive
use proc_macro::TokenStream;
use quote::quote;
use syn::{Data, DeriveInput, Fields, parse_macro_input};

#[proc_macro_derive(Describe, attributes(describe))]
pub fn derive_describe(input: TokenStream) -> TokenStream {
    let input = parse_macro_input!(input as DeriveInput);
    expand(input).unwrap_or_else(syn::Error::into_compile_error).into()
}

fn expand(input: DeriveInput) -> syn::Result<proc_macro2::TokenStream> {
    let name = &input.ident;
    let Data::Struct(data) = &input.data else {
        return Err(syn::Error::new_spanned(name, "Describe only works for structs"));
    };
    let Fields::Named(fields) = &data.fields else {
        return Err(syn::Error::new_spanned(name, "Describe needs fields with names"));
    };

    let mut names = Vec::new();
    let mut types = Vec::new();
    for field in &fields.named {
        if is_skipped(field)? {
            continue;
        }
        let ident = field.ident.as_ref().expect("named fields have a name");
        let ty = &field.ty;
        names.push(ident.to_string());
        types.push(quote!(#ty).to_string().replace(' ', ""));
    }

    let (impl_generics, ty_generics, where_clause) = input.generics.split_for_impl();
    Ok(quote! {
        impl #impl_generics #name #ty_generics #where_clause {
            pub fn describe() -> &'static [(&'static str, &'static str)] {
                &[#((#names, #types)),*]
            }
        }
    })
}
// endregion

// region: skip
fn is_skipped(field: &syn::Field) -> syn::Result<bool> {
    let mut skip = false;
    for attr in &field.attrs {
        if attr.path().is_ident("describe") {
            attr.parse_nested_meta(|meta| {
                if meta.path.is_ident("skip") {
                    skip = true;
                    return Ok(());
                }
                Err(meta.error("unknown option, expected `skip`"))
            })?;
        }
    }
    Ok(skip)
}
// endregion

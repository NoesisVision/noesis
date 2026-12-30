using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Json;

namespace NoesisVision.TechToolkit.Api.Endpoints;

public static partial class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Makes the JSON of requests strict: a number sent as a string, a member of a constructor left out,
        /// a member that the type does not have, a member sent twice, and <c>null</c> for a member that is not nullable
        /// are refused with 400 before any code of the application runs.
        /// A value object is written as its value and read through its constructor, so that a value it refuses is a 400
        /// too, with the code of its <c>InvalidValueError</c>. An enum is written as the name of its member and read from
        /// the name of one member, in any case; a number, an unknown name and a list of names are a 400. Every OpenAPI
        /// document describes an enum by the names of its members, says what a list or a dictionary contains, and leaves
        /// <c>additionalProperties: false</c> out, so that a response can get a new member without breaking a client that
        /// checks it against the schema.
        /// A struct with one public constructor needs every parameter of it without a default value, as a class does,
        /// although System.Text.Json creates the struct with its parameterless constructor. A <c>null</c> item of a list
        /// is still let through: a validator refuses it.
        /// </summary>
        public WebApplicationBuilder AddStrictJson()
        {
            builder.Services.ConfigureHttpJsonOptions(options =>
            {
                options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
                options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
                options.SerializerOptions.AllowDuplicateProperties = false;
                options.SerializerOptions.RespectNullableAnnotations = true;
                options.SerializerOptions.RespectRequiredConstructorParameters = true;
                options.SerializerOptions.TypeInfoResolver = (options.SerializerOptions.TypeInfoResolver ?? new DefaultJsonTypeInfoResolver())
                    .WithAddedModifier(RequiredStructMembers.RequireTheParametersOfItsConstructor);
                options.SerializerOptions.Converters.Add(new ValueObjectJsonConverterFactory());
                options.SerializerOptions.Converters.Add(new EnumMemberJsonConverterFactory());
            });

            builder.Services.ConfigureAll<OpenApiOptions>(options => options
                .AddSchemaTransformer<EnumSchemas>()
                .AddSchemaTransformer<ItemSchemas>()
                .AddSchemaTransformer<OpenSchemas>());

            return builder;
        }
    }
}

using System.Reflection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.Extensions.Primitives;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[InAdapter]
internal static class StrictParameters
{
    public static EndpointFilterDelegate RequireMemberNamesForEnums(EndpointFilterFactoryContext context, EndpointFilterDelegate next)
    {
        var enums = context.MethodInfo.GetParameters().SelectMany(EnumsOf).ToArray();
        if (enums.Length == 0)
            return next;

        foreach (var parameter in enums.Where(parameter => parameter.Source != Source.Other))
            EnumNames.RequireSameInJson(EnumOf(parameter.Type));

        return invocation =>
        {
            foreach (var parameter in enums)
            {
                // The message of ASP.NET, so that every parameter that cannot be read is answered the same way.
                var text = TextOf(invocation.HttpContext, parameter);
                if (!parameter.Reads(text))
                    throw new BadHttpRequestException(
                        $"Failed to bind parameter \"{parameter.Type.Name} {parameter.Name}\" from \"{text}\".");
            }

            return next(invocation);
        };
    }

    private static IEnumerable<EnumParameter> EnumsOf(ParameterInfo parameter)
    {
        if (parameter.GetCustomAttribute<AsParametersAttribute>() is null)
            return IsEnum(parameter.ParameterType) ? [EnumParameter.Of(parameter.Name!, parameter.ParameterType, parameter)] : [];

        var constructorParameters = parameter.ParameterType.GetConstructors()
            .SelectMany(constructor => constructor.GetParameters())
            .ToLookup(constructorParameter => constructorParameter.Name, StringComparer.OrdinalIgnoreCase);

        return parameter.ParameterType.GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Where(property => IsEnum(property.PropertyType))
            .Select(property => EnumParameter.Of(
                property.Name, property.PropertyType, AttributedOf(property, constructorParameters[property.Name])));
    }

    private static bool IsEnum(Type type) => EnumOf(type).IsEnum;

    private static Type EnumOf(Type type)
    {
        var single = type.IsArray ? type.GetElementType()! : type;
        return Nullable.GetUnderlyingType(single) ?? single;
    }

    private static ICustomAttributeProvider AttributedOf(PropertyInfo property, IEnumerable<ParameterInfo> constructorParameters) =>
        property.GetCustomAttributes(true).Any(IsSource)
            ? property
            : constructorParameters.FirstOrDefault(constructorParameter => constructorParameter.GetCustomAttributes(true).Any(IsSource))
            ?? (ICustomAttributeProvider)property;

    private static bool IsSource(object attribute) =>
        attribute is IFromRouteMetadata or IFromQueryMetadata or IFromHeaderMetadata or IFromFormMetadata or IFromBodyMetadata or IFromServiceMetadata;

    private static StringValues TextOf(HttpContext http, EnumParameter parameter) => parameter.Source switch
    {
        Source.Route => http.Request.RouteValues.GetValueOrDefault(parameter.Key)?.ToString(),
        Source.Query => http.Request.Query[parameter.Key],
        Source.Header when parameter.Type.IsArray => http.Request.Headers.GetCommaSeparatedValues(parameter.Key),
        Source.Header => http.Request.Headers[parameter.Key],
        Source.Form => http.Request.HasFormContentType ? http.Request.Form[parameter.Key] : StringValues.Empty,
        Source.RouteOrQuery => http.Request.RouteValues.TryGetValue(parameter.Key, out var route)
            ? route?.ToString()
            : http.Request.Query[parameter.Key],
        _ => StringValues.Empty
    };

    private enum Source { RouteOrQuery, Route, Query, Header, Form, Other }

    private sealed record EnumParameter(string Name, Type Type, string Key, Source Source)
    {
        public static EnumParameter Of(string name, Type type, ICustomAttributeProvider member)
        {
            var attributes = member.GetCustomAttributes(true);
            return attributes.OfType<IFromRouteMetadata>().FirstOrDefault() is { } route ? new(name, type, route.Name ?? name, Source.Route)
                : attributes.OfType<IFromQueryMetadata>().FirstOrDefault() is { } query ? new(name, type, query.Name ?? name, Source.Query)
                : attributes.OfType<IFromHeaderMetadata>().FirstOrDefault() is { } header ? new(name, type, header.Name ?? name, Source.Header)
                : attributes.OfType<IFromFormMetadata>().FirstOrDefault() is { } form ? new(name, type, form.Name ?? name, Source.Form)
                : attributes.Any(IsSource) ? new(name, type, name, Source.Other)
                : new(name, type, name, Source.RouteOrQuery);
        }

        public bool Reads(StringValues text) => Type.IsArray ? text.All(IsMemberOrNothing) : IsMemberOrNothing(text.ToString());

        private bool IsMemberOrNothing(string? text) => string.IsNullOrEmpty(text) || Enum.IsDefined(EnumOf(Type), text);
    }
}

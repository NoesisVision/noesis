using System.Reflection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[InAdapter]
internal static class StrictParameters
{
    public static EndpointFilterDelegate RefuseNumbersForEnums(EndpointFilterFactoryContext context, EndpointFilterDelegate next)
    {
        var enums = context.MethodInfo.GetParameters().SelectMany(EnumsOf).ToArray();
        if (enums.Length == 0)
            return next;

        return invocation =>
        {
            var numbers = enums.Where(parameter => TextOf(invocation.HttpContext, parameter).Any(IsNumber)).ToArray();
            if (numbers.Length > 0)
                throw new InputValidationException(
                    numbers.ToDictionary(parameter => parameter.Name, _ => new[] { InputErrorCodes.Unreadable }),
                    "An enum is read by the name of its member, not by a number.");

            return next(invocation);
        };
    }

    private static IEnumerable<EnumParameter> EnumsOf(ParameterInfo parameter)
    {
        if (parameter.GetCustomAttribute<AsParametersAttribute>() is null)
            return IsEnum(parameter.ParameterType) ? [EnumParameter.Of(parameter.Name!, parameter)] : [];

        var constructorParameters = parameter.ParameterType.GetConstructors()
            .SelectMany(constructor => constructor.GetParameters())
            .ToLookup(constructorParameter => constructorParameter.Name, StringComparer.OrdinalIgnoreCase);

        return parameter.ParameterType.GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Where(property => IsEnum(property.PropertyType))
            .Select(property => EnumParameter.Of(property.Name, AttributedOf(property, constructorParameters[property.Name])));
    }

    private static bool IsEnum(Type type)
    {
        var single = type.IsArray ? type.GetElementType()! : type;
        return (Nullable.GetUnderlyingType(single) ?? single).IsEnum;
    }

    private static ICustomAttributeProvider AttributedOf(PropertyInfo property, IEnumerable<ParameterInfo> constructorParameters) =>
        property.GetCustomAttributes(true).Any(IsSource)
            ? property
            : constructorParameters.FirstOrDefault(constructorParameter => constructorParameter.GetCustomAttributes(true).Any(IsSource))
            ?? (ICustomAttributeProvider)property;

    private static bool IsSource(object attribute) =>
        attribute is IFromRouteMetadata or IFromQueryMetadata or IFromHeaderMetadata or IFromBodyMetadata or IFromServiceMetadata;

    private static IEnumerable<string?> TextOf(HttpContext http, EnumParameter parameter) => parameter.Source switch
    {
        Source.Route => [http.Request.RouteValues.GetValueOrDefault(parameter.Key)?.ToString()],
        Source.Query => http.Request.Query[parameter.Key],
        Source.Header => http.Request.Headers[parameter.Key],
        Source.RouteOrQuery => http.Request.RouteValues.TryGetValue(parameter.Key, out var route)
            ? [route?.ToString()]
            : http.Request.Query[parameter.Key],
        _ => []
    };

    private static bool IsNumber(string? text) => text?.TrimStart() is [>= '0' and <= '9' or '-' or '+', ..];

    private enum Source { RouteOrQuery, Route, Query, Header, Other }

    private sealed record EnumParameter(string Name, string Key, Source Source)
    {
        public static EnumParameter Of(string name, ICustomAttributeProvider member)
        {
            var attributes = member.GetCustomAttributes(true);
            return attributes.OfType<IFromRouteMetadata>().FirstOrDefault() is { } route ? new(name, route.Name ?? name, Source.Route)
                : attributes.OfType<IFromQueryMetadata>().FirstOrDefault() is { } query ? new(name, query.Name ?? name, Source.Query)
                : attributes.OfType<IFromHeaderMetadata>().FirstOrDefault() is { } header ? new(name, header.Name ?? name, Source.Header)
                : attributes.Any(IsSource) ? new(name, name, Source.Other)
                : new(name, name, Source.RouteOrQuery);
        }
    }
}

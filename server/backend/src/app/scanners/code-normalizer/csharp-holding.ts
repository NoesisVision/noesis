import type { HoldingIdiom } from './holding-idiom';

export function heldCapturedParameters(): HoldingIdiom {
  return (_type, members) =>
    members.flatMap((member) =>
      member.kind === 'method' &&
      member.languageSpecific['csharp.primaryConstructor'] === true
        ? member.signature.parameters
            .filter(
              (parameter) =>
                parameter.languageSpecific['csharp.captured'] === true,
            )
            .map((parameter) => ({ member, parameter: parameter.name }))
        : [],
    );
}

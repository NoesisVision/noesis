# 3. Remove `ToDomainModel`

**Component:** `EnumExtensions`. **Kind:** removal of a public member. **Breaking:** yes, before 1.0.

## What is wrong today

`"pallet".ToDomainModel<Packing>()` has no caller in the toolkits or in the example application, only its own test. Its
README line says that it reads "the member of an enum that a command or a query names, in any case". It accepts more:

| Text           | Result for `enum Packing { Box, Pallet }` |
| -------------- | ----------------------------------------- |
| `"1"`          | `Pallet`                                  |
| `"7"`          | `7`, no member of the enum                |
| `"Box,Pallet"` | `Pallet`                                  |
| `" box "`      | `Box`                                     |

## Proposal

Delete the method, its test file and its README line. Every way in already has a stricter reader:

- the body of a request: `EnumMemberJsonConverterFactory`, which `AddStrictJson` registers;
- a column of the database: `FromStoredName<T>()`.

An application that needs it can call `Enum.Parse<T>(text, ignoreCase: true)`, which is the whole method.

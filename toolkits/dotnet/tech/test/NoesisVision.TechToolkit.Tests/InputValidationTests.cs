using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Tests;

public sealed class InputValidationTests
{
    [Fact]
    public async Task Every_validator_of_the_input_runs_and_all_failures_refuse_it_before_the_use_case()
    {
        var ran = false;
        var useCase = Validating((Note note) => { ran = true; return Task.FromResult(note.Text); }, new TextRules(), new LengthRules());

        var refused = await Assert.ThrowsAsync<InputValidationException>(() => useCase(new Note("bad\ttext that is long")));

        Assert.Equal(["Text"], refused.Errors.Keys);
        Assert.Equal(2, refused.Errors["Text"].Length);
        Assert.False(ran);
    }

    [Fact]
    public async Task An_input_without_validators_reaches_the_use_case()
    {
        var useCase = Validating((Note note) => Task.FromResult(note.Text));

        Assert.Equal("anything\t", await useCase(new Note("anything\t")));
    }

    private static UseCase<Note, string> Validating(UseCase<Note, string> inner, params IValidator<Note>[] validators) =>
        new ServiceCollection()
            .AddScoped(_ => inner)
            .AddSingleton<IEnumerable<IValidator<Note>>>(validators)
            .AddScoped<ValidatingUseCase<Note, string>>()
            .BuildServiceProvider()
            .GetRequiredService<ValidatingUseCase<Note, string>>()
            .Run;

    private sealed record Note(string Text);

    private sealed class TextRules : AbstractValidator<Note>
    {
        public TextRules() => RuleFor(note => note.Text).NoControlCharacters();
    }

    private sealed class LengthRules : AbstractValidator<Note>
    {
        public LengthRules() => RuleFor(note => note.Text).MaximumLength(10);
    }
}

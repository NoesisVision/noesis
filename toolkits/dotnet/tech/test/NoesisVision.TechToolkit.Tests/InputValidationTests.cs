using System.Collections.Immutable;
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
        Assert.Equal(["control-characters", "maximum-length"], refused.Errors["Text"]);
        Assert.StartsWith("Input validation failed. Text: 'Text' must not contain control characters. Text: ", refused.Message);
        Assert.False(ran);
    }

    [Theory]
    [InlineData("", "required")]
    [InlineData("shout", "invalid")]
    [InlineData("later", "too-late")]
    [InlineData("never", "invalid")]
    public async Task A_rule_has_its_own_code_or_that_of_its_kind(string text, string code)
    {
        var useCase = Validating((Note note) => Task.FromResult(note.Text), new CodeRules());

        var refused = await Assert.ThrowsAsync<InputValidationException>(() => useCase(new Note(text)));

        Assert.Equal([code], refused.Errors["Text"]);
    }

    [Fact]
    public async Task An_input_without_validators_reaches_the_use_case()
    {
        var useCase = Validating((Note note) => Task.FromResult(note.Text));

        Assert.Equal("anything\t", await useCase(new Note("anything\t")));
    }

    [Fact]
    public void A_list_may_have_as_many_items_as_the_rule_allows()
    {
        var validator = new CountRules();

        Assert.True(validator.Validate(new Notes([])).IsValid);
        Assert.True(validator.Validate(new Notes(["one", "two"])).IsValid);
        Assert.True(validator.Validate(new Notes(default)).IsValid);
    }

    [Fact]
    public void A_list_with_more_items_is_refused_with_the_limit_in_the_message()
    {
        var failure = Assert.Single(new CountRules().Validate(new Notes(["one", "two", "three"])).Errors);

        Assert.Equal("Texts", failure.PropertyName);
        Assert.Equal("maximum-count", failure.ErrorCode);
        Assert.Equal("'Texts' must not have more than 2 items.", failure.ErrorMessage);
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

    private sealed record Notes(ImmutableArray<string> Texts);

    private sealed class CountRules : AbstractValidator<Notes>
    {
        public CountRules() => RuleFor(notes => notes.Texts).MaximumCount(2);
    }

    private sealed class TextRules : AbstractValidator<Note>
    {
        public TextRules() => RuleFor(note => note.Text).NoControlCharacters();
    }

    private sealed class CodeRules : AbstractValidator<Note>
    {
        public CodeRules()
        {
            RuleFor(note => note.Text).NotEmpty();
            RuleFor(note => note.Text).Must(text => text != "shout");
            RuleFor(note => note.Text).NotEqual("later").WithErrorCode("too-late");
            RuleFor(note => note).Custom((note, context) =>
            {
                if (note.Text == "never")
                    context.AddFailure("Text", "Never is not a time.");
            });
        }
    }

    private sealed class LengthRules : AbstractValidator<Note>
    {
        public LengthRules() => RuleFor(note => note.Text).MaximumLength(10);
    }
}

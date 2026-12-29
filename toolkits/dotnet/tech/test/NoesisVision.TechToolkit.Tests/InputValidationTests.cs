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
        Assert.Equal("Input validation failed. Text: control-characters, maximum-length", refused.Message);
        Assert.False(ran);
    }

    [Fact]
    public async Task The_message_does_not_quote_the_input()
    {
        var number = new InlineValidator<Note>();
        number.RuleFor(note => note.Text.Length).InclusiveBetween(1, 5).OverridePropertyName("Length");
        var useCase = Validating((Note note) => Task.FromResult(note.Text), number);

        var refused = await Assert.ThrowsAsync<InputValidationException>(() => useCase(new Note(new string('a', 4711))));

        Assert.Equal("Input validation failed. Length: inclusive-between", refused.Message);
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

    [Theory]
    [InlineData("a\u0000b")]
    [InlineData("a\nb")]
    [InlineData("a\u0085b")]
    [InlineData("a\u2028b")]
    [InlineData("a\u202Eb")]
    [InlineData("a\u200Bb")]
    [InlineData("a\uFEFFb")]
    [InlineData("a\U000E0041b")]
    public void Text_with_a_character_that_nobody_sees_is_refused(string text) =>
        Assert.Equal("control-characters", Assert.Single(new TextRules().Validate(new Note(text)).Errors).ErrorCode);

    [Theory]
    [InlineData("Zażółć gęślą jaźń 漢字 «ok»")]
    [InlineData("\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645")]
    [InlineData("\U0001F469\u200D\U0001F4BB")]
    [InlineData("a\u00A0b")]
    public void Text_of_any_script_and_emoji_is_accepted(string text) =>
        Assert.True(new TextRules().Validate(new Note(text)).IsValid);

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

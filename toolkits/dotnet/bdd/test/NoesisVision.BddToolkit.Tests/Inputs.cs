namespace NoesisVision.BddToolkit.Tests;

public sealed class Inputs
{
    public int Last { get; private set; } = -1;

    public void Set(params int[] values) => Last = Digits(values);
    public int Digits(params int[] values) => values.Aggregate(0, (number, digit) => number * 10 + digit);
    public Task SetAsync(params int[] values) => Task.Run(() => Set(values));
    public Task<int> DigitsAsync(params int[] values) => Task.Run(() => Digits(values));
    public ValueTask SetValueTask(params int[] values) => new(SetAsync(values));
    public ValueTask<int> DigitsValueTask(params int[] values) => new(DigitsAsync(values));
}

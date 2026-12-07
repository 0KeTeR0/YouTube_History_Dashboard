/** Small form controls of the side bar: segmented buttons and sliders over fixed steps. */
import type { ComponentChildren } from 'preact';

export function Segmented<T extends string>(props: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset class="seg" aria-label={props.label}>
      {props.options.map((option) => (
        <button
          type="button"
          key={option.value}
          aria-pressed={option.value === props.value}
          disabled={props.disabled}
          onClick={() => props.onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

/** Index of the step closest to `value` (a stored value may lie between steps). */
export function nearestStep(steps: readonly number[], value: number): number {
  let best = 0;
  for (let index = 1; index < steps.length; index++) {
    if (Math.abs((steps[index] as number) - value) < Math.abs((steps[best] as number) - value)) best = index;
  }
  return best;
}

/** A slider over `steps`, showing the current step. */
export function StepSlider(props: {
  label: string;
  steps: readonly number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  hint?: ComponentChildren;
}) {
  const index = nearestStep(props.steps, props.value);
  return (
    <div class="field">
      <div class="label">
        {props.label} <span class="value">{props.format(props.value)}</span>
      </div>
      <input
        type="range"
        aria-label={props.label}
        min={0}
        max={props.steps.length - 1}
        step={1}
        value={index}
        onInput={(event) => props.onChange(props.steps[Number(event.currentTarget.value)] as number)}
      />
      {props.hint === undefined ? null : <div class="hint">{props.hint}</div>}
    </div>
  );
}

/**
 * A min–max slider over `steps`: the first step of the low handle means "no minimum", the last step of the
 * high handle "no maximum" (null bounds).
 */
export function DualStepSlider(props: {
  label: string;
  steps: readonly number[];
  min: number | null;
  max: number | null;
  format: (min: number | null, max: number | null) => string;
  onChange: (min: number | null, max: number | null) => void;
  hint?: ComponentChildren;
}) {
  const last = props.steps.length - 1;
  const low = props.min === null ? 0 : nearestStep(props.steps, props.min);
  const high = props.max === null ? last : nearestStep(props.steps, props.max);
  const emit = (nextLow: number, nextHigh: number) =>
    props.onChange(
      nextLow === 0 ? null : (props.steps[nextLow] as number),
      nextHigh === last ? null : (props.steps[nextHigh] as number),
    );
  const percent = (index: number) => `calc(8px + (100% - 16px) * ${index / last})`;
  return (
    <div class="field">
      <div class="label">
        {props.label} <span class="value">{props.format(props.min, props.max)}</span>
      </div>
      <div class="dual">
        <div class="track" />
        <div class="range" style={{ left: percent(low), right: `calc(100% - ${percent(high)})` }} />
        <input
          type="range"
          aria-label={`${props.label} : minimum`}
          min={0}
          max={last}
          step={1}
          value={low}
          onInput={(event) => {
            const next = Math.min(Number(event.currentTarget.value), high);
            event.currentTarget.value = String(next);
            emit(next, high);
          }}
        />
        <input
          type="range"
          aria-label={`${props.label} : maximum`}
          min={0}
          max={last}
          step={1}
          value={high}
          onInput={(event) => {
            const next = Math.max(Number(event.currentTarget.value), low);
            event.currentTarget.value = String(next);
            emit(low, next);
          }}
        />
      </div>
      {props.hint === undefined ? null : <div class="hint">{props.hint}</div>}
    </div>
  );
}

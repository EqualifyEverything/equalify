import { KeyboardEvent, MouseEvent, Ref, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Select, {
  ActionMeta,
  ClearIndicatorProps,
  components as selectComponents,
  GroupBase,
  MultiValue,
  MultiValueRemoveProps,
  SelectInstance,
} from "react-select";
import CreatableSelect, { CreatableProps } from "react-select/creatable";
import { useSelectStyles } from "../utils/useSelectStyles";
import styles from "./MultiSelect.module.scss";

type Instance<Option> = SelectInstance<Option, true, GroupBase<Option>>;

export type MultiSelectProps<Option> = Omit<
  CreatableProps<Option, true, GroupBase<Option>>,
  "isMulti" | "styles" | "ref"
> & {
  /** Offer to create an option from what was typed (react-select/creatable) */
  creatable?: boolean;
  /** What one selected item is, for screen readers: "Remove tag Housing" */
  itemLabel: string;
  /** Plural of itemLabel, if adding "s" isn't it */
  itemLabelPlural?: string;
  /** Name of the "clear all" button; defaults to "Clear all <items>" */
  clearAllLabel?: string;
  ref?: Ref<Instance<Option>>;
};

// Keydown stops at our buttons: react-select's container would otherwise take
// Space to open the menu (and cancel the button press with it), and Backspace
// or Delete to remove a value.
const stopSelectKeys = (e: KeyboardEvent) => e.stopPropagation();

/**
 * A react-select multi-select that screen reader and keyboard users can fully
 * operate, with the app's shared styling (useSelectStyles).
 *
 * react-select draws each selected item's "remove" and the "clear all"
 * controls as plain divs: Tab never reaches them, and "clear all" is
 * aria-hidden, so VoiceOver can't find it at all. Here each keeps
 * react-select's own styled div (look, hover and mouse handling) with a real
 * button inside, which Tab, VO-Space and VoiceOver's Buttons rotor (VO-U)
 * all reach.
 *
 * When one of those buttons removes something, focus moves to the item that
 * took its place (or the one before, if it was last), or to the input once
 * none are left, and a status message says what was removed. Mouse clicks and
 * Backspace in the input are left to react-select, which keeps focus in the
 * input and announces those itself.
 *
 * `value` must be controlled. Everything else passes through to react-select.
 */
export const MultiSelect = <Option,>({
  creatable = false,
  itemLabel,
  itemLabelPlural = `${itemLabel}s`,
  clearAllLabel = `Clear all ${itemLabelPlural}`,
  ref,
  onChange,
  value,
  components,
  ...selectProps
}: MultiSelectProps<Option>) => {
  const sharedStyles = useSelectStyles();
  const instanceRef = useRef<Instance<Option> | null>(null);
  // Set when one of our buttons removes something; acted on once the new value is in
  const pendingFocus = useRef<{ index: number; countBefore: number } | null>(null);
  const [status, setStatus] = useState("");

  const current = (value ?? []) as readonly Option[];

  const setRefs = useCallback(
    (instance: Instance<Option> | null) => {
      instanceRef.current = instance;
      if (typeof ref === "function") ref(instance);
      else if (ref) ref.current = instance;
    },
    [ref]
  );

  const announce = (message: string) => {
    // Cleared first so the same message twice in a row is still read out
    setStatus("");
    window.setTimeout(() => setStatus(message), 100);
  };

  const optionValue = (option: Option) =>
    instanceRef.current?.getOptionValue(option) ?? (option as { value?: string }).value;
  const optionLabel = (option: Option) =>
    instanceRef.current?.getOptionLabel(option) ?? (option as { label?: string }).label ?? "";

  const handleChange = (selected: MultiValue<Option>, meta: ActionMeta<Option>) => {
    pendingFocus.current = null;
    const active = document.activeElement as HTMLElement | null;
    const fromOurButton =
      !!active?.closest("[data-multiselect-button]") &&
      !!instanceRef.current?.controlRef?.contains(active);

    if (meta.action === "remove-value" && meta.removedValue) {
      const removed = meta.removedValue;
      const index = current.findIndex((option) => optionValue(option) === optionValue(removed));
      // A touch can send both touchend and click; only act on the first
      if (index === -1) return;
      if (fromOurButton) {
        pendingFocus.current = { index, countBefore: current.length };
        announce(`Removed ${itemLabel} ${optionLabel(removed)}.`);
      }
    } else if (meta.action === "clear") {
      // A pointer press can reach both the mousedown and click handlers
      if (current.length === 0) return;
      if (fromOurButton) {
        pendingFocus.current = { index: 0, countBefore: current.length };
        announce(`Cleared all ${itemLabelPlural}.`);
      }
    }
    onChange?.(selected, meta);
  };

  // Runs after react-select has put focus back in its input (it does that on
  // every removal), so this has the final say. Waits for the parent to pass
  // the shorter value down, since value is controlled.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending || current.length >= pending.countBefore) return;
    pendingFocus.current = null;
    const buttons = instanceRef.current?.controlRef?.querySelectorAll<HTMLButtonElement>("[data-multiselect-remove]") ?? [];
    const next = buttons[Math.min(pending.index, buttons.length - 1)];
    if (next) next.focus();
    else instanceRef.current?.focus();
  });

  // Built once per label set: a new component on every render would remount
  // the buttons and lose focus
  const accessibleComponents = useMemo(() => {
    const MultiValueRemove = (props: MultiValueRemoveProps<Option, true, GroupBase<Option>>) => (
      // react-select's div keeps its onClick, which does the removing, for
      // clicks that bubble up from the button too. Its button role and label
      // move to the real button.
      <selectComponents.MultiValueRemove {...props} innerProps={{ ...props.innerProps, role: undefined, "aria-label": undefined }}>
        <button
          type="button"
          data-multiselect-button
          data-multiselect-remove
          aria-label={`Remove ${itemLabel} ${props.selectProps.getOptionLabel(props.data)}`}
          className={styles.button}
          onKeyDown={stopSelectKeys}
        >
          <selectComponents.CrossIcon size={14} />
        </button>
      </selectComponents.MultiValueRemove>
    );

    const ClearIndicator = (props: ClearIndicatorProps<Option, true, GroupBase<Option>>) => (
      <selectComponents.ClearIndicator {...props} innerProps={{ ...props.innerProps, "aria-hidden": undefined }}>
        <button
          type="button"
          data-multiselect-button
          aria-label={clearAllLabel}
          className={`${styles.button} ${styles.clearAll}`}
          // react-select's div clears on a pointer mousedown and puts focus
          // back in the input; this handles keyboard and VoiceOver presses,
          // which don't send a mousedown (detail is 0 for those)
          onClick={(e: MouseEvent) => { if (e.detail === 0) props.clearValue(); }}
          onKeyDown={stopSelectKeys}
        >
          <selectComponents.CrossIcon />
        </button>
      </selectComponents.ClearIndicator>
    );

    return { MultiValueRemove, ClearIndicator };
  }, [itemLabel, clearAllLabel]);

  // The shared look, with the padding moved from react-select's divs onto the
  // buttons inside them, so the whole control is the button's hit area and
  // focus ring
  const multiSelectStyles = {
    ...sharedStyles,
    multiValueRemove: (base: any) => ({
      ...sharedStyles.multiValueRemove(base),
      paddingLeft: 0,
      paddingRight: 0,
    }),
    clearIndicator: (base: any) => ({
      ...sharedStyles.clearIndicator(base),
      padding: 0,
      // The shared style fades this to 0.6, which would fade the focus ring too
      ":focus-within": { opacity: 1 },
    }),
  };

  const SelectComponent = creatable ? CreatableSelect : Select;

  return (
    <>
      <SelectComponent<Option, true, GroupBase<Option>>
        {...selectProps}
        ref={setRefs}
        isMulti
        value={value}
        onChange={handleChange}
        styles={multiSelectStyles}
        components={{ ...accessibleComponents, ...components }}
      />
      <span role="status" className="sr-only">{status}</span>
    </>
  );
};

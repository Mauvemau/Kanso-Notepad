import { JIS_ROWS, jisOutput, type JisKey } from '../jisInput';
import { useLocalization } from '../i18n/Localization';

type Props = {
  shifted: boolean;
  katakana?: boolean;
  pressed?: ReadonlySet<string>;
  onPress?: (code: string, key: string) => void;
  onShift?: () => void;
  onKatakana?: () => void;
  disabled?: boolean;
};

/** Reference and clickable keyboard share the same physical-key data and geometry. */
export function JisKeyboard({
  shifted,
  katakana = false,
  pressed,
  onPress,
  onShift,
  onKatakana,
  disabled = false,
}: Props) {
  const { t } = useLocalization();
  const key = (item: JisKey, units = 4) => {
    const output = jisOutput(item.code, shifted, katakana);
    const className = `jis-key ${pressed?.has(item.code) ? 'is-pressed' : ''}`;
    const contents = (
      <>
        <span className="jis-key-label">{item.label}</span>
        <strong>{output}</strong>
      </>
    );
    const common = {
      className,
      'data-code': item.code,
      style: { gridColumn: `span ${units}` },
      title: `${item.label} → ${output}`,
    };
    return onPress ? (
      <button
        type="button"
        key={item.code}
        {...common}
        disabled={disabled}
        aria-label={output ?? item.label}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => onPress(item.code, item.label)}
      >
        {contents}
      </button>
    ) : (
      <div key={item.code} {...common}>
        {contents}
      </div>
    );
  };
  const utility = (
    label: string,
    units: number,
    codes: string[],
    action?: () => void,
    active = false,
    className = '',
  ) => {
    const common = {
      className: `jis-key jis-utility ${className} ${active ? 'is-shifted' : ''} ${codes.some((code) => pressed?.has(code)) ? 'is-pressed' : ''}`,
      style: className === 'jis-enter' ? undefined : { gridColumn: `span ${units}` },
      'data-code': codes[0],
    };
    return action ? (
      <button
        type="button"
        {...common}
        disabled={disabled}
        aria-label={label}
        aria-pressed={
          (onShift && codes[0] === 'ShiftLeft') ||
          (onShift && codes[0] === 'ShiftRight') ||
          (onKatakana && codes[0] === 'CapsLock')
            ? active
            : undefined
        }
        onPointerDown={(event) => event.preventDefault()}
        onClick={action}
      >
        {label}
      </button>
    ) : (
      <div {...common}>{label}</div>
    );
  };
  const press = (code: string, label: string) => (onPress ? () => onPress(code, label) : undefined);
  return (
    <div
      className="jis-keyboard-scroll"
      tabIndex={onPress ? undefined : 0}
      role="region"
      aria-label={t('JIS keyboard reference')}
    >
      <div className="jis-keyboard">
        {utility('半角/全角', 4, ['Backquote'])}
        {JIS_ROWS[0].map((item) => key(item))}
        {utility('⌫', 4, ['Backspace'], press('Backspace', 'Backspace'))}
        {utility('Tab', 6, ['Tab'], press('Tab', 'Tab'))}
        {JIS_ROWS[1].map((item) => key(item))}
        {utility('Enter ↵', 6, ['Enter'], press('Enter', 'Enter'), false, 'jis-enter')}
        {utility('Caps Lock', 7, ['CapsLock'], onKatakana, katakana)}
        {JIS_ROWS[2].map((item, index) => key(item, index === 11 ? 3 : 4))}
        {utility('Shift', 9, ['ShiftLeft'], onShift, shifted)}
        {JIS_ROWS[3].map((item) => key(item))}
        {utility('Shift', 7, ['ShiftRight'], onShift, shifted)}
        {utility('Ctrl', 6, ['ControlLeft'])}
        {utility('Alt', 6, ['AltLeft'])}
        {utility('無変換', 8, ['NonConvert'])}
        {utility(t('Space'), 20, ['Space'], press('Space', ' '))}
        {utility('変換', 8, ['Convert'])}
        {utility('かな', 6, ['KanaMode'])}
        {utility('Ctrl', 6, ['ControlRight'])}
      </div>
    </div>
  );
}

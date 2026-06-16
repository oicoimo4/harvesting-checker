/**
 * AddressInput — Symbol アドレスの入力フォーム。
 * ローディング中はスピナー表示。
 */
import { useState } from 'react';
import { t } from '@/lib/i18n';

interface Props {
  initial?: string;
  loading?: boolean;
  onSubmit: (address: string) => void;
}

export function AddressInput({ initial = '', loading = false, onSubmit }: Props) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="address-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      <input
        className="address-input"
        type="text"
        placeholder={t('addressPlaceholder')}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        aria-label={t('addressPlaceholder')}
        disabled={loading}
      />
      <button className="btn" type="submit" disabled={loading || !value.trim()}>
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" />
            {t('addressLoading')}
          </>
        ) : (
          t('addressSubmit')
        )}
      </button>
    </form>
  );
}

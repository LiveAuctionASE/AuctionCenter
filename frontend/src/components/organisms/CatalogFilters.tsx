import { useState, type FormEvent } from 'react';
import type { Auction } from '../../types/auction';
import {
  catalogSorts,
  cleanFilters,
  defaultFilters,
  filterErrors,
  maxSearchLength,
  type CatalogFilters as Filters,
} from '../../utils/catalogSearch';
import { Button } from '../atoms/Button';
import { TextField } from '../molecules/TextField';
import { SelectField } from '../molecules/SelectField';
function formFor(key: string, applied: Filters) {
  return { key, values: applied, errors: filterErrors(applied) };
}
function unknownAuctionLabel(auctions?: Auction[], failed?: boolean) {
  if (auctions) return 'Auction not available';
  return failed ? 'Selected auction' : 'Loading auctions…';
}
// The applied filters come from the address bar. The form keeps its own copy
// while the visitor types, and takes the address again after Back/Forward.
export function CatalogFilters({
  applied,
  auctions,
  auctionsFailed,
  onApply,
}: {
  applied: Filters;
  auctions?: Auction[];
  auctionsFailed?: boolean;
  onApply: (filters: Filters) => void;
}) {
  const key = JSON.stringify(applied);
  const [form, setForm] = useState(() => formFor(key, applied));
  if (form.key !== key) setForm(formFor(key, applied));
  const { values, errors } = form;
  const field = (name: keyof Filters) => ({
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setForm({ ...form, values: { ...values, [name]: event.target.value } }),
  });
  const knownAuction =
    !values.auctionId || auctions?.some((item) => item.id === values.auctionId);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = cleanFilters(values);
    const nextErrors = filterErrors(next);
    setForm({ ...form, errors: nextErrors });
    const invalid = nextErrors.minPrice ? 'minPrice' : 'maxPrice';
    if (!nextErrors[invalid]) return onApply(next);
    const input = event.currentTarget.elements.namedItem(invalid);
    if (input instanceof HTMLElement) input.focus();
  }
  // The address may already have no filters, so also reset what was typed.
  function clear() {
    setForm(formFor(key, defaultFilters));
    onApply(defaultFilters);
  }
  return (
    <form
      role="search"
      aria-label="Lot search"
      className="catalog-filters"
      noValidate
      onSubmit={submit}
    >
      <div className="catalog-wide">
        <TextField
          {...field('search')}
          label="Search"
          hint="Searches lot titles and descriptions."
          type="search"
          maxLength={maxSearchLength}
        />
      </div>
      <SelectField {...field('auctionId')} label="Auction">
        <option value="">All auctions</option>
        {auctions?.map((auction) => (
          <option key={auction.id} value={auction.id}>
            {auction.title}
          </option>
        ))}
        {!knownAuction && (
          <option value={values.auctionId}>
            {unknownAuctionLabel(auctions, auctionsFailed)}
          </option>
        )}
      </SelectField>
      <TextField
        {...field('minPrice')}
        label="Lowest starting price (€)"
        inputMode="decimal"
        autoComplete="off"
        error={errors.minPrice}
      />
      <TextField
        {...field('maxPrice')}
        label="Highest starting price (€)"
        inputMode="decimal"
        autoComplete="off"
        error={errors.maxPrice}
      />
      <SelectField {...field('sort')} label="Sort by">
        {catalogSorts.map((sort) => (
          <option key={sort.value} value={sort.value}>
            {sort.label}
          </option>
        ))}
      </SelectField>
      <div className="button-row catalog-wide">
        <Button type="submit">Search</Button>
        <Button variant="secondary" onClick={clear}>
          Clear all
        </Button>
      </div>
    </form>
  );
}

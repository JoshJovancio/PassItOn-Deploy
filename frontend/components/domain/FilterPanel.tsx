import { Button } from "@/components/ui/Button";
import { RangeSlider } from "@/components/ui/RangeSlider";
import { Select } from "@/components/ui/Select";
import { formatCondition, formatIdr, formatTransactionType } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Category, ItemCondition, TransactionType } from "@/types/api";

export interface CatalogFilterValues {
  category: string;
  type: TransactionType | "";
  condition: ItemCondition | "";
  radius: number;
  maxPrice: number;
  expandRadius: boolean;
}

export interface FilterPanelProps {
  categories: Category[];
  values: CatalogFilterValues;
  maxPriceCap?: number;
  onChange: (next: CatalogFilterValues) => void;
  onReset: () => void;
  className?: string;
}

const TRANSACTION_TYPES: TransactionType[] = [
  "SALE",
  "RENT",
  "EXCHANGE",
  "FREE",
];

const ITEM_CONDITIONS: ItemCondition[] = ["NEW", "LIKE_NEW", "USED_FAIR"];

export function FilterPanel({
  categories,
  values,
  maxPriceCap = 5_000_000,
  onChange,
  onReset,
  className,
}: FilterPanelProps) {
  function update<K extends keyof CatalogFilterValues>(
    key: K,
    val: CatalogFilterValues[K],
  ) {
    onChange({ ...values, [key]: val });
  }

  return (
    <aside
      aria-label="Search filters"
      className={cn(
        "self-start rounded-[18px] border border-line bg-paper p-5",
        className,
      )}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[17px] font-semibold text-ink">Filters</h3>
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-bold text-primary hover:underline"
        >
          Reset
        </button>
      </div>

      {/* Category */}
      <div className="pb-4">
        <Select
          label="Category"
          value={values.category}
          onChange={(e) => update("category", e.target.value)}
          wrapperClassName="mb-0"
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
      </div>

      {/* Transaction Type */}
      <div className="border-t border-line py-4">
        <span className="mb-2.5 block text-xs font-bold text-ink">
          Listing type
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => update("type", "")}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
              values.type === ""
                ? "border-primary bg-primary text-white"
                : "border-line bg-paper text-ink hover:border-primary",
            )}
          >
            All
          </button>
          {TRANSACTION_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() =>
                update("type", values.type === type ? "" : type)
              }
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                values.type === type
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-paper text-ink hover:border-primary",
              )}
            >
              {formatTransactionType(type)}
            </button>
          ))}
        </div>
      </div>

      {/* Condition */}
      <div className="border-t border-line py-4">
        <span className="mb-2.5 block text-xs font-bold text-ink">
          Condition
        </span>
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="radio"
              name="filter-condition"
              checked={values.condition === ""}
              onChange={() => update("condition", "")}
              className="accent-primary"
            />
            Any condition
          </label>
          {ITEM_CONDITIONS.map((cond) => (
            <label
              key={cond}
              className="flex cursor-pointer items-center gap-2 text-xs text-ink"
            >
              <input
                type="radio"
                name="filter-condition"
                checked={values.condition === cond}
                onChange={() => update("condition", cond)}
                className="accent-primary"
              />
              {formatCondition(cond)}
            </label>
          ))}
        </div>
      </div>

      {/* Search Radius */}
      <div className="border-t border-line py-4">
        <RangeSlider
          label="Search radius"
          min={1}
          max={25}
          step={1}
          value={values.radius}
          valueLabel={`${values.radius} km`}
          disabled={values.expandRadius}
          onChange={(val) => update("radius", val)}
        />
        <div className="mt-1 flex justify-between text-[10px] text-muted">
          <span>1 km</span>
          <span>25 km</span>
        </div>
      </div>

      {/* Max Price */}
      <div className="border-t border-line py-4">
        <RangeSlider
          label="Max price"
          min={0}
          max={maxPriceCap}
          step={25_000}
          value={values.maxPrice}
          valueLabel={
            values.maxPrice >= maxPriceCap
              ? "Any"
              : formatIdr(values.maxPrice)
          }
          onChange={(val) => update("maxPrice", val)}
        />
      </div>

      {/* Distance / Expand Radius */}
      <div className="border-t border-line pt-4">
        <label className="flex cursor-pointer items-start gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={values.expandRadius}
            onChange={(e) => update("expandRadius", e.target.checked)}
            className="mt-0.5 accent-primary"
          />
          <span>
            <strong className="block font-semibold">Expand search radius</strong>
            <span className="text-[11px] text-muted">
              Show items outside your neighbourhood radius, sorted by distance.
            </span>
          </span>
        </label>

        <Button
          variant="outline"
          size="sm"
          onClick={onReset}
          className="mt-4 w-full"
        >
          Clear all filters
        </Button>
      </div>
    </aside>
  );
}

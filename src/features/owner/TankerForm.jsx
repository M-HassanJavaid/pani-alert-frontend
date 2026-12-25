import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { MapPicker } from '@/components/lazyMap.jsx';
import {
  Button,
  Card,
  ChipGroup,
  ErrorBanner,
  Input,
  Loaded,
  MultiChipGroup,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { applyFieldErrors, toNumber } from '@/lib/forms.js';
import {
  DEFAULT_MIN_TRIP_GALLONS,
  TANKER_CAPACITIES,
  formatGallons,
  formatMoney,
  formatPhone,
  ownerSetupSchema,
} from '@/shared/index.js';
import { useOwnerMutation } from './common.jsx';

const NAMES = Object.keys(ownerSetupSchema.shape);
const capacities = TANKER_CAPACITIES.map((g) => ({ value: g, label: formatGallons(g) }));

function Form({ areas, settings, submitLabel, save, onSaved }) {
  const [showMap, setShowMap] = useState(Boolean(settings.waterSourceLocation));
  const form = useForm({
    resolver: zodResolver(ownerSetupSchema),
    defaultValues: {
      ...Object.fromEntries(NAMES.map((n) => [n, settings[n]])),
      phone: settings.phone ? formatPhone(settings.phone) : '',
      vehicleNo: settings.vehicleNo ?? '',
      waterSource: settings.waterSource ?? '',
      areaIds: settings.areaIds ?? [],
      minTripGallons: settings.minTripGallons ?? DEFAULT_MIN_TRIP_GALLONS,
    },
  });
  const { errors } = form.formState;
  const send = useOwnerMutation(save, {
    onSuccess: onSaved,
    onError: (e) => applyFieldErrors(e, form.setError, NAMES),
  });
  const number = (name, label, helper) => (
    <Input
      label={label}
      helper={helper}
      inputMode="numeric"
      error={errors[name]?.message}
      {...form.register(name, { setValueAs: toNumber })}
    />
  );
  return (
    <form
      noValidate
      className="grid items-start gap-4 lg:grid-cols-2"
      onSubmit={form.handleSubmit((v) => send.mutate(v))}
    >
      <Card title="Your tanker" className="grid gap-4">
        <Input
          label="Business name"
          autoComplete="organization"
          error={errors.businessName?.message}
          {...form.register('businessName')}
        />
        <Input
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0300-1234567"
          helper="Customers see it only after you accept their order."
          error={errors.phone?.message}
          {...form.register('phone')}
        />
        <Controller
          control={form.control}
          name="capacityGallons"
          render={({ field }) => (
            <ChipGroup
              label="Tanker capacity"
              options={capacities}
              value={field.value}
              onChange={field.onChange}
              error={errors.capacityGallons?.message}
            />
          )}
        />
        <Input
          label="Vehicle number"
          placeholder="JZ-4821"
          autoCapitalize="characters"
          error={errors.vehicleNo?.message}
          {...form.register('vehicleNo')}
        />
        <Input
          label="Water source"
          placeholder="NIPA hydrant"
          error={errors.waterSource?.message}
          {...form.register('waterSource')}
        />
        {showMap ? (
          <Controller
            control={form.control}
            name="waterSourceLocation"
            render={({ field }) => (
              <MapPicker
                label="Map to place your water source"
                value={field.value ?? undefined}
                onChange={field.onChange}
              />
            )}
          />
        ) : (
          <Button variant="quiet" onClick={() => setShowMap(true)}>
            Mark the water source on a map
          </Button>
        )}
        <Controller
          control={form.control}
          name="areaIds"
          render={({ field }) => (
            <MultiChipGroup
              label="Areas you serve"
              options={areas.map((a) => ({ value: a.id, label: a.name }))}
              value={field.value}
              onChange={field.onChange}
              error={errors.areaIds?.message}
            />
          )}
        />
      </Card>
      <div className="grid gap-4">
        <Card title="Your prices" className="grid gap-4">
          {number(
            'pricePer1000',
            'Price per 1,000 gallons (Rs)',
            `The official rate is ${formatMoney(settings.officialRate1000)}. Customers see both.`,
          )}
          {number(
            'deliveryCharge',
            'Delivery charge per trip (Rs)',
            'Neighbours who share a trip split this.',
          )}
          {number('minTripGallons', 'Smallest trip (gallons)', 'We warn you about smaller trips.')}
          <p className="text-small text-slate-700">
            New prices apply to new orders. Trips already open keep their price.
          </p>
        </Card>
        {send.isError && <ErrorBanner error={send.error} />}
        <Button type="submit" block online busy={send.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Tanker, areas and prices: the setup page and Settings use the same form. */
export function TankerForm(props) {
  const areas = useQuery({
    queryKey: ['areas'],
    queryFn: () => api.get('/areas'),
    staleTime: Infinity,
  });
  return <Loaded query={areas}>{(list) => <Form areas={list} {...props} />}</Loaded>;
}

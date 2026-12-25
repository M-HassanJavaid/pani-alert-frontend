import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { MapPicker } from '@/components/lazyMap.jsx';
import {
  Banner,
  Button,
  Card,
  ChipGroup,
  ErrorBanner,
  FieldError,
  Input,
  Loaded,
  Select,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { useMe } from '@/lib/hooks.js';
import { toast } from '@/lib/toast.js';
import { TANK_GALLONS, formatNumber, homeSchema } from '@/shared/index.js';

const NAMES = ['areaId', 'lane', 'houseNo', 'landmark', 'type', 'tankGallons', 'location', 'phone'];
const tankOptions = TANK_GALLONS.map((g, i) => ({
  value: g,
  label: `${formatNumber(g)}${i === TANK_GALLONS.length - 1 ? '+' : ''} gal`,
}));

/** Rough middle of an area, to start the pin somewhere sensible. */
function centreOf(area) {
  const ring = area.polygon.coordinates[0].slice(0, -1);
  const mean = (i) => ring.reduce((sum, p) => sum + p[i], 0) / ring.length;
  return { lat: mean(1), lng: mean(0) };
}

function Waitlist({ location }) {
  const form = useForm({ defaultValues: { areaName: '' } });
  const join = useMutation({
    mutationFn: ({ areaName }) => api.post('/homes/waitlist', { areaName, location }),
  });
  if (join.isSuccess)
    return (
      <Banner variant="success">
        Thank you. We will email you when we start serving your area.
      </Banner>
    );
  const submit = (e) => {
    // This form sits inside the address form's card, so keep its submit to itself.
    e.stopPropagation();
    return form.handleSubmit((v) => join.mutate(v))(e);
  };
  return (
    <Card title="We do not serve this area yet">
      <form noValidate className="grid gap-3" onSubmit={submit}>
        <p>
          Move the pin if it is in the wrong place, or tell us your area and we will let you know.
        </p>
        <Input
          label="Your area"
          error={form.formState.errors.areaName?.message}
          {...form.register('areaName', { required: 'Enter your area.' })}
        />
        {join.isError && <ErrorBanner error={join.error} />}
        <Button type="submit" variant="secondary" online busy={join.isPending}>
          Tell me when you serve it
        </Button>
      </form>
    </Card>
  );
}

function Form({ areas, home, submitLabel, onSaved }) {
  const [moved, setMoved] = useState(false);
  const [locating, setLocating] = useState(false);
  const form = useForm({
    resolver: zodResolver(homeSchema),
    defaultValues: home
      ? { ...home, areaId: home.area.id }
      : {
          areaId: '',
          lane: '',
          houseNo: '',
          landmark: '',
          type: 'house',
          tankGallons: undefined,
          location: undefined,
        },
  });
  const { errors } = form.formState;
  const askPhone = !useMe().data?.phone;
  const [areaId, type, location] = form.watch(['areaId', 'type', 'location']);
  const area = areas.find((a) => a.id === areaId);

  const save = useMutation({
    mutationFn: (values) =>
      home ? api.patch(`/homes/${home.id}`, { ...values, moved }) : api.post('/homes', values),
    onSuccess: onSaved,
    onError: (e) => applyFieldErrors(e, form.setError, NAMES),
  });
  const outside = save.error?.code === 'HOME_OUTSIDE_AREA';

  const setLocation = (point) => {
    form.setValue('location', point, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
    if (outside) save.reset();
  };
  const locate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setLocation({ lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setLocating(false);
        toast('We could not find your location. Drag the pin instead.');
      },
      { timeout: 10_000, enableHighAccuracy: true },
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form noValidate id="address-form" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Card title="Your address" className="grid gap-4">
          <Select
            label="Area"
            error={errors.areaId?.message}
            {...form.register('areaId', {
              onChange: (e) => {
                const next = areas.find((a) => a.id === e.target.value);
                if (next) setLocation(centreOf(next));
              },
            })}
          >
            <option value="">Choose your area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <ChipGroup
                label="Home type"
                options={[
                  { value: 'house', label: 'House' },
                  { value: 'apartment', label: 'Apartment' },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Lane or street"
              placeholder="Lane 4"
              autoComplete="address-line2"
              error={errors.lane?.message}
              {...form.register('lane')}
            />
            <Input
              label={type === 'apartment' ? 'Flat number' : 'House number'}
              placeholder={type === 'apartment' ? '3B, Rose Heights' : 'A-12'}
              error={errors.houseNo?.message}
              {...form.register('houseNo')}
            />
          </div>
          <Input
            label="Landmark"
            optional
            placeholder="Near the park gate"
            error={errors.landmark?.message}
            {...form.register('landmark')}
          />
          <Controller
            control={form.control}
            name="tankGallons"
            render={({ field }) => (
              <ChipGroup
                label="Tank size"
                options={tankOptions}
                value={field.value}
                onChange={field.onChange}
                error={errors.tankGallons?.message}
              />
            )}
          />
          {askPhone && (
            <Input
              label="Mobile number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0300-1234567"
              helper="For the driver. The tanker owner sees it only after accepting your order."
              error={errors.phone?.message}
              {...form.register('phone')}
            />
          )}
          {home && (
            <ChipGroup
              label="What changed?"
              options={[
                { value: false, label: 'Correcting this address' },
                { value: true, label: 'I moved house' },
              ]}
              value={moved}
              onChange={setMoved}
              helper={moved ? 'Your past deliveries stay with the old address.' : undefined}
            />
          )}
        </Card>
      </form>
      <div className="grid content-start gap-4">
        <Card
          title="Map pin"
          action={
            'geolocation' in navigator && (
              <Button small variant="secondary" icon={LocateFixed} busy={locating} onClick={locate}>
                Use my current location
              </Button>
            )
          }
        >
          <p className="mb-3 text-slate-700">Drag the pin to your gate so the driver finds you.</p>
          <MapPicker value={location} onChange={setLocation} polygon={area?.polygon} />
          <FieldError>{errors.location && 'Place the pin on your home.'}</FieldError>
        </Card>
        {outside && <Waitlist location={location} />}
        {save.isError && !outside && <ErrorBanner error={save.error} />}
        <Button type="submit" form="address-form" block online busy={save.isPending}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

export function AddressForm(props) {
  const areas = useQuery({
    queryKey: ['areas'],
    queryFn: () => api.get('/areas'),
    staleTime: Infinity,
  });
  return <Loaded query={areas}>{(list) => <Form areas={list} {...props} />}</Loaded>;
}

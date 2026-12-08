import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleCheck, Minus, Plus, Trash2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Share, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { PickerSheet, type PickerOption } from '@/components/PickerSheet';
import { Button, Card, Divider, GroupLabel, NavBar, Press, Screen, toast, Txt } from '@/components/ui';
import type { ActivityOption, Invoice, InvoiceLine } from '@/data';
import { useActivities, useCreateInvoice, useGuest } from '@/data/hooks';
import { money, moneyExact } from '@/lib/money';
import { openTextMessage } from '@/lib/sms';
import { addDays, localDate, now, parseLocal } from '@/lib/time';
import { fonts, useTheme, webSwitchThumb } from '@/theme';

const NONE = 'none';
const PAY_NOW: PickerOption<string>[] = ['100', '50', '30', '25'].map((v) => ({
  key: v,
  label: v === '100' ? 'Full amount' : `${v}% deposit`,
}));
const DUE_IN: PickerOption<string>[] = ['3', '7', '14', '30'].map((v) => ({
  key: v,
  label: `${v} days`,
}));

interface Line {
  id: number;
  name: string;
  qty: number;
  price: string;
}

const toCents = (text: string) => {
  const n = Number.parseFloat(text.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
const emailOk = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
const phoneOk = (v: string) => v.replace(/\D/g, '').length >= 8;

/**
 * New invoice, the same as the web dashboard's: for anyone (a guest, a group,
 * a company), linked to an activity or not, paid in full or by deposit from a
 * link sent by email and/or text.
 */
export default function NewInvoice() {
  const { guestId } = useLocalSearchParams<{ guestId?: string }>();
  const guest = useGuest(guestId ?? '');
  if (guestId && guest.isPending) {
    return (
      <Screen header={<NavBar title="New invoice" />}>
        <View />
      </Screen>
    );
  }
  const g = guest.data?.guest;
  return (
    <InvoiceForm
      key={g?.id ?? 'blank'}
      initial={{
        name: g?.name ?? '',
        email: g?.email ?? '',
        phone: g?.phone ?? '',
      }}
    />
  );
}

function InvoiceForm({ initial }: { initial: { name: string; email: string; phone: string } }) {
  const { c } = useTheme();
  const router = useRouter();
  const create = useCreateInvoice();
  const activities = useActivities();
  const today = localDate(now());

  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
  const [activity, setActivity] = useState<string>(NONE);
  const [date, setDate] = useState<string>(NONE);
  const [party, setParty] = useState(0);
  const [lines, setLines] = useState<Line[]>([{ id: 1, name: '', qty: 1, price: '' }]);
  const [discount, setDiscount] = useState('');
  const [deposit, setDeposit] = useState('100');
  const [days, setDays] = useState('7');
  const [byEmail, setByEmail] = useState(true);
  const [byText, setByText] = useState(false);
  const [note, setNote] = useState('');
  const [picker, setPicker] = useState<'activity' | 'date' | 'pay' | 'due' | null>(null);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<{
    invoice: Invoice;
    sent: boolean;
    reason?: string;
  } | null>(null);

  const linked = activities.data?.find((a) => a.slug === activity) ?? null;
  const items: InvoiceLine[] = lines.map((l) => ({
    name: l.name.trim(),
    qty: l.qty,
    price: toCents(l.price),
  }));
  const subtotal = items.reduce((s, l) => s + l.qty * l.price, 0);
  const off = Math.min(subtotal, toCents(discount));
  const total = Math.max(0, subtotal - off);
  const payNow = linked ? Math.round((total * Number(deposit)) / 100) : total;

  const problem =
    name.trim().length < 2
      ? 'Add who it is for'
      : byEmail && !emailOk(email)
        ? 'Add a valid email, or send by text only'
        : byText && !phoneOk(phone)
          ? 'Add a mobile number to send by text'
          : !byEmail && !byText
            ? 'Choose how to send it'
            : items.some((l) => l.name.length < 2)
              ? 'Describe every line'
              : total <= 0
                ? 'The total has to be more than zero'
                : null;

  function update(id: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  // Picking an activity fills the first line from its price, if nothing was typed yet.
  function pickActivity(slug: string) {
    setActivity(slug);
    setPicker(null);
    const next = activities.data?.find((a) => a.slug === slug);
    if (!next || lines.some((l) => l.name.trim() || l.price)) return;
    setLines([
      {
        id: 1,
        name: next.name,
        qty: next.perGroup ? 1 : Math.max(1, party || 1),
        price: next.price ? String(next.price / 100) : '',
      },
    ]);
  }

  // A per-guest activity line follows the guest count until it is edited by hand.
  function changeParty(next: number) {
    setParty(next);
    if (!linked || linked.perGroup) return;
    setLines((ls) => ls.map((l, i) => (i === 0 && l.name === linked.name ? { ...l, qty: Math.max(1, next) } : l)));
  }

  async function submit() {
    setTouched(true);
    if (problem) return;
    try {
      const res = await create.mutateAsync({
        draft: {
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          activity: linked?.slug ?? null,
          date: linked && date !== NONE ? date : null,
          party: Math.max(1, party),
          items,
          discount: off,
          depositPercent: linked ? Number(deposit) : 100,
          dueDays: Number(days),
          notes: note.trim(),
        },
        send: { email: byEmail },
      });
      setDone(res);
      if (res.reason) toast.error(res.reason);
      if (byText) void textLink(res.invoice);
    } catch (e) {
      toast.error(e);
    }
  }

  async function textLink(invoice: Invoice) {
    const first = name.trim().split(' ')[0];
    const body = invoice.payUrl
      ? `Hi ${first}, here is invoice ${invoice.label} for ${money(invoice.dueNow)}. You can pay here: ${invoice.payUrl}`
      : `Hi ${first}, invoice ${invoice.label} for ${money(invoice.total)} is on its way to your email.`;
    const ok = await openTextMessage(phone, body);
    if (!ok) toast.error('This device can’t send texts.');
  }

  if (done) return <Sent result={done} phone={byText ? phone : ''} onText={() => void textLink(done.invoice)} onDone={() => router.back()} />;

  const activityOptions: PickerOption<string>[] = [
    {
      key: NONE,
      label: 'Not linked to an activity',
      detail: 'Merchandise, rentals, an event, anything',
    },
    ...(activities.data ?? []).map((a: ActivityOption) => ({
      key: a.slug,
      label: a.name,
      detail: a.price ? `${money(a.price)} ${a.perGroup ? 'per group' : 'per guest'}` : undefined,
    })),
  ];
  const dateOptions: PickerOption<string>[] = [
    { key: NONE, label: 'No date' },
    ...Array.from({ length: 120 }, (_, i) => {
      const key = addDays(today, i);
      const label = format(parseLocal(`${key}T12:00`), 'EEE, MMM d, yyyy');
      return {
        key,
        label: i === 0 ? `Today, ${label.slice(5)}` : i === 1 ? `Tomorrow, ${label.slice(5)}` : label,
      };
    }),
  ];

  return (
    <Screen
      header={<NavBar title="New invoice" />}
      footer={
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="caption" color={touched && problem ? 'dangerText' : 'muted'} align="center">
            {touched && problem
              ? problem
              : linked && Number(deposit) < 100
                ? `They pay ${moneyExact(payNow)} now. The rest is due before the trip.`
                : `They pay ${moneyExact(payNow)}${linked ? '' : ' plus tax'} from the link.`}
          </Txt>
          <Button label="Send invoice" loading={create.isPending} onPress={() => void submit()} />
        </View>
      }
      contentStyle={{ gap: 12, paddingTop: 4 }}>
      <GroupLabel>Bill to</GroupLabel>
      <Card padded={false}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Name or company" autoComplete="name" />
        <Divider inset={16} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="billing@company.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          optional={!byEmail}
        />
        <Divider inset={16} />
        <Field
          label="Mobile"
          value={phone}
          onChangeText={setPhone}
          placeholder="+1 808 555 0134"
          keyboardType="phone-pad"
          autoComplete="tel"
          optional={!byText}
        />
      </Card>

      <GroupLabel>For</GroupLabel>
      <Card padded={false}>
        <ValueRow label="Activity" value={linked?.name ?? 'Not linked'} onPress={() => setPicker('activity')} />
        {linked ? (
          <>
            <Divider inset={16} />
            <ValueRow
              label="Date"
              value={date === NONE ? 'No date' : format(parseLocal(`${date}T12:00`), 'EEE, MMM d, yyyy')}
              onPress={() => setPicker('date')}
            />
            <Divider inset={16} />
            <View style={styles.row}>
              <Txt variant="body" style={styles.rowLabel}>
                Guests
              </Txt>
              <Stepper value={party} min={0} onChange={changeParty} label="Guests" />
            </View>
          </>
        ) : null}
      </Card>

      <GroupLabel>What you are charging for</GroupLabel>
      <Card padded={false}>
        {lines.map((l, i) => (
          <View
            key={l.id}
            style={[
              styles.line,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.divider,
              },
            ]}>
            <View style={styles.lineTop}>
              <TextInput
                value={l.name}
                onChangeText={(t) => update(l.id, { name: t })}
                placeholder={i === 0 ? 'Private sunset sail for 20' : 'Description'}
                placeholderTextColor={c.faint}
                accessibilityLabel={`Line ${i + 1} description`}
                style={[styles.lineName, { color: c.text }]}
              />
              {lines.length > 1 ? (
                <Press onPress={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} accessibilityLabel={`Remove line ${i + 1}`} style={styles.iconHit}>
                  <Trash2 size={18} color={c.muted} />
                </Press>
              ) : null}
            </View>
            <View style={styles.lineBottom}>
              <Stepper value={l.qty} min={1} onChange={(qty) => update(l.id, { qty })} label={`Line ${i + 1} quantity`} />
              <Txt variant="body" color="muted">
                ×
              </Txt>
              <MoneyInput value={l.price} onChange={(price) => update(l.id, { price })} label={`Line ${i + 1} price`} placeholder="Price" />
              <Txt variant="bodyStrong" tabular style={{ flex: 1, textAlign: 'right' }}>
                {money(l.qty * toCents(l.price))}
              </Txt>
            </View>
          </View>
        ))}
        <View style={[styles.addRow, { borderTopColor: c.divider }]}>
          <Press
            onPress={() =>
              setLines((ls) => [
                ...ls,
                {
                  id: Math.max(...ls.map((x) => x.id)) + 1,
                  name: '',
                  qty: 1,
                  price: '',
                },
              ])
            }
            style={styles.addBtn}
            accessibilityLabel="Add a line">
            <Plus size={18} color={c.primaryInk} />
            <Txt variant="label" color="primaryInk">
              Add a line
            </Txt>
          </Press>
          <View style={{ flex: 1 }} />
          <Txt variant="body" color="text2">
            Discount
          </Txt>
          <MoneyInput value={discount} onChange={setDiscount} label="Discount" placeholder="0" />
        </View>
      </Card>
      <View style={styles.total}>
        <Txt variant="body" color="text2" style={{ fontSize: 16 }}>
          Total
        </Txt>
        <Txt variant="title2" tabular>
          {moneyExact(total)}
        </Txt>
      </View>
      {linked ? null : (
        <Txt variant="caption" color="muted" style={{ marginHorizontal: 4, marginTop: -8 }}>
          Tax is added at your business rate
        </Txt>
      )}

      <GroupLabel>Payment</GroupLabel>
      <Card padded={false}>
        {linked ? (
          <>
            <ValueRow label="Pay now" value={PAY_NOW.find((o) => o.key === deposit)?.label ?? ''} onPress={() => setPicker('pay')} />
            <Divider inset={16} />
          </>
        ) : null}
        <ValueRow label="Due within" value={`${days} days`} onPress={() => setPicker('due')} />
      </Card>

      <GroupLabel>Send by</GroupLabel>
      <Card padded={false}>
        <SwitchRow label="Email" value={byEmail} onChange={setByEmail} />
        <Divider inset={16} />
        <SwitchRow label="Text" value={byText} onChange={setByText} />
      </Card>

      <GroupLabel>Note on the invoice</GroupLabel>
      <Card padded={false}>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Thanks for choosing us. The balance is due 14 days before the day."
          placeholderTextColor={c.faint}
          multiline
          accessibilityLabel="Note on the invoice"
          style={[styles.note, { color: c.text }]}
        />
      </Card>

      <PickerSheet
        visible={picker === 'activity'}
        title="For"
        options={activityOptions}
        selected={activity}
        onSelect={pickActivity}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === 'date'}
        title="Date"
        options={dateOptions}
        selected={date}
        onSelect={(k) => {
          setDate(k);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === 'pay'}
        title="Pay now"
        options={PAY_NOW}
        selected={deposit}
        onSelect={(k) => {
          setDeposit(k);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === 'due'}
        title="Due within"
        options={DUE_IN}
        selected={days}
        onSelect={(k) => {
          setDays(k);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </Screen>
  );
}

function Sent({
  result,
  phone,
  onText,
  onDone,
}: {
  result: { invoice: Invoice; sent: boolean; reason?: string };
  phone: string;
  onText: () => void;
  onDone: () => void;
}) {
  const { c } = useTheme();
  const { invoice } = result;
  return (
    <Screen
      header={<NavBar title={invoice.label} />}
      footer={
        <>
          {invoice.payUrl ? (
            <Button
              label={phone ? 'Text link' : 'Share link'}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() =>
                phone
                  ? onText()
                  : void Share.share({
                      message: `Invoice ${invoice.label}: ${invoice.payUrl}`,
                      url: invoice.payUrl,
                    })
              }
            />
          ) : null}
          <Button label="Done" style={{ flex: 1 }} onPress={onDone} />
        </>
      }
      contentStyle={{ gap: 16, paddingTop: 24 }}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <CircleCheck size={48} color={result.sent || phone ? c.successText : c.muted} strokeWidth={1.75} />
        <Txt variant="title2" align="center">
          {result.sent ? 'Invoice sent' : phone ? 'Invoice ready to text' : 'Invoice saved'}
        </Txt>
        <Txt variant="body" color="text2" align="center">
          {result.sent
            ? `Emailed to ${invoice.customerEmail}.${phone ? ' Your Messages app opens with the link.' : ''}`
            : (result.reason ?? (phone ? 'Your Messages app opens with the link.' : 'Copy the link to send it yourself.'))}
        </Txt>
      </View>
      <Card style={{ gap: 12 }}>
        {invoice.items.map((l, i) => (
          <Row key={i} label={l.qty > 1 ? `${l.name} × ${l.qty}` : l.name} value={moneyExact(l.qty * l.price)} />
        ))}
        {invoice.discount ? <Row label="Discount" value={`−${moneyExact(invoice.discount)}`} muted /> : null}
        {invoice.tax ? <Row label="Tax" value={moneyExact(invoice.tax)} muted /> : null}
        <Divider />
        <Row label="Total" value={moneyExact(invoice.total)} strong />
        {invoice.dueNow < invoice.total ? <Row label="Due now" value={moneyExact(invoice.dueNow)} /> : null}
        {invoice.dueDate ? <Row label="Due by" value={format(parseLocal(`${invoice.dueDate}T12:00`), 'MMM d, yyyy')} muted /> : null}
      </Card>
    </Screen>
  );
}

function Field({ label, optional, ...input }: { label: string; optional?: boolean } & TextInputProps) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <Txt variant="body" style={styles.rowLabel}>
        {label}
      </Txt>
      <TextInput
        placeholderTextColor={c.faint}
        accessibilityLabel={label}
        {...input}
        placeholder={optional ? 'Optional' : input.placeholder}
        style={[styles.fieldInput, { color: c.text }]}
      />
    </View>
  );
}

function ValueRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={`${label}: ${value}`} style={styles.row}>
      <Txt variant="body" style={styles.rowLabel}>
        {label}
      </Txt>
      <Txt variant="body" color="primaryInk" numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 16 }}>
        {value}
      </Txt>
    </Press>
  );
}

function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <Txt variant="body" style={[styles.rowLabel, { flex: 1 }]}>
        {label}
      </Txt>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.primary, false: c.borderStrong }}
        thumbColor="#FFFFFF"
        {...webSwitchThumb}
        accessibilityLabel={`Send by ${label.toLowerCase()}`}
      />
    </View>
  );
}

function Stepper({ value, min, onChange, label }: { value: number; min: number; onChange: (v: number) => void; label: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.stepper, { borderColor: c.borderStrong }]} accessibilityLabel={`${label}: ${value}`}>
      <Press onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} accessibilityLabel={`Fewer, ${label}`} style={styles.stepBtn}>
        <Minus size={16} color={value <= min ? c.faint : c.text} />
      </Press>
      <Txt variant="bodyStrong" tabular style={{ minWidth: 22, textAlign: 'center' }}>
        {value}
      </Txt>
      <Press onPress={() => onChange(value + 1)} accessibilityLabel={`More, ${label}`} style={styles.stepBtn}>
        <Plus size={16} color={c.text} />
      </Press>
    </View>
  );
}

function MoneyInput({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.money, { borderColor: c.borderStrong }]}>
      <Txt variant="body" color="muted">
        $
      </Txt>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
        placeholder={placeholder}
        placeholderTextColor={c.faint}
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        style={[styles.moneyInput, { color: c.text }]}
      />
    </View>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }): ReactNode {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Txt variant={strong ? 'label' : 'body'} color={muted ? 'muted' : 'text'} style={{ flex: 1, fontSize: strong ? 16 : 15 }} numberOfLines={2}>
        {label}
      </Txt>
      <Txt variant={strong ? 'label' : 'body'} color={muted ? 'muted' : 'text'} tabular style={{ fontSize: strong ? 16 : 15 }}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  rowLabel: { width: 84, fontSize: 16 },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    height: 52,
    fontSize: 16,
    ...fonts.regular,
  },
  line: { padding: 16, gap: 12 },
  lineTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineName: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    minHeight: 28,
    padding: 0,
    ...fonts.medium,
  },
  lineBottom: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderWidth: 1,
    borderRadius: 12,
  },
  stepBtn: {
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  money: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    gap: 2,
    width: 96,
  },
  moneyInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontSize: 16,
    padding: 0,
    ...fonts.regular,
  },
  iconHit: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 4,
    marginTop: 4,
  },
  note: {
    minHeight: 96,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    textAlignVertical: 'top',
    ...fonts.regular,
  },
});

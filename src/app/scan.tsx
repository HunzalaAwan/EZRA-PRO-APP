import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Check, Keyboard, ScanLine, Search, TriangleAlert, X, Zap, ZapOff } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Press, toast, Txt } from '@/components/ui';
import type { Booking } from '@/data';
import { useCheckIn, useFindBooking } from '@/data/hooks';
import { env } from '@/lib/env';
import { haptics } from '@/lib/haptics';
import { moneyExact } from '@/lib/money';
import { whenLabel } from '@/lib/time';
import { fonts, radius, useTheme } from '@/theme';

type Result =
  | { kind: 'checked_in'; booking: Booking; wasHere: boolean }
  | { kind: 'found'; booking: Booking }
  | { kind: 'wrong_departure'; booking: Booking }
  | { kind: 'missing'; code: string };

export default function Scan() {
  const { mode, departureId } = useLocalSearchParams<{ mode?: string; departureId?: string }>();
  const finding = mode === 'find';
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(finding);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const busy = useRef(false);
  const find = useFindBooking();
  const checkIn = useCheckIn();

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function lookup(raw: string) {
    if (busy.current || !raw.trim()) return;
    busy.current = true;
    try {
      const booking = await find.mutateAsync(raw);
      if (!booking) {
        haptics.error();
        setResult({ kind: 'missing', code: raw.trim().slice(0, 40) });
        return;
      }
      if (finding) {
        haptics.success();
        setResult({ kind: 'found', booking });
        return;
      }
      if (departureId && booking.departureId !== departureId) {
        haptics.warning();
        setResult({ kind: 'wrong_departure', booking });
        return;
      }
      const wasHere = booking.status === 'checked_in' || booking.status === 'completed';
      if (!wasHere) await checkIn.mutateAsync({ id: booking.id, here: true });
      if (wasHere) haptics.warning();
      else haptics.success();
      setResult({ kind: 'checked_in', booking: { ...booking, status: 'checked_in' }, wasHere });
    } catch (e) {
      toast.error(e);
    } finally {
      busy.current = false;
    }
  }

  function onScanned(scan: BarcodeScanningResult) {
    if (result || busy.current) return;
    void lookup(scan.data);
  }

  async function undo(b: Booking) {
    try {
      await checkIn.mutateAsync({ id: b.id, here: false });
      setResult(null);
      toast.success('Check-in undone');
    } catch (e) {
      toast.error(e);
    }
  }

  const cameraReady = permission?.granted && !manual;

  return (
    <View style={[styles.fill, { backgroundColor: '#0E0B16' }]}>
      {cameraReady ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr', 'code128', 'pdf417', 'aztec'] }}
          onBarcodeScanned={result ? undefined : onScanned}
        />
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton icon={X} label="Close scanner" variant="glass" onPress={close} />
        <Txt variant="heading" color="#FFFFFF" style={{ fontSize: 16 }}>
          {finding ? 'Find a booking' : 'Scan tickets'}
        </Txt>
        {cameraReady ? (
          <IconButton icon={torch ? ZapOff : Zap} label={torch ? 'Torch off' : 'Torch on'} variant="glass" onPress={() => setTorch((t) => !t)} />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {!manual ? (
        permission && !permission.granted ? (
          <View style={styles.center}>
            <View style={[styles.permIcon, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
              <Camera size={30} color="#FFFFFF" />
            </View>
            <Txt variant="title2" color="#FFFFFF" align="center">
              Allow camera access
            </Txt>
            <Txt variant="body" color="rgba(255,255,255,0.78)" align="center">
              The camera is used to scan ticket QR codes
            </Txt>
            <Button label={permission.canAskAgain ? 'Allow camera' : 'Open settings'} onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <View pointerEvents="none" style={styles.finderWrap}>
            <View style={styles.finder}>
              <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 24 }]} />
              <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 24 }]} />
              <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 24 }]} />
              <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 24 }]} />
            </View>
            <Txt variant="body" color="rgba(255,255,255,0.86)" align="center">
              {find.isPending ? 'Finding booking…' : 'Scan the QR code on the ticket'}
            </Txt>
          </View>
        )
      ) : (
        <View style={styles.manualHint} pointerEvents="none">
          <Search size={30} color="rgba(255,255,255,0.7)" />
          <Txt variant="body" color="rgba(255,255,255,0.78)" align="center">
            {finding ? 'Search by guest name or booking reference.' : 'Enter the reference printed under the QR code.'}
          </Txt>
        </View>
      )}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
          <View style={[styles.grabber, { backgroundColor: c.borderStrong }]} />

          {result ? (
            <ResultView
              result={result}
              finding={finding}
              onNext={() => setResult(null)}
              onUndo={undo}
              onOpen={(b) => router.replace(`/booking/${b.id}`)}
            />
          ) : manual ? (
            <View style={{ gap: 12 }}>
              <Txt variant="label" color="text2" nativeID="code-label">
                {finding ? 'Booking reference or guest name' : 'Booking reference'}
              </Txt>
              <TextInput
                accessibilityLabelledBy="code-label"
                value={code}
                onChangeText={setCode}
                placeholder="EZR-8KQ2M"
                placeholderTextColor={c.faint}
                autoCapitalize={finding ? 'words' : 'characters'}
                autoCorrect={false}
                autoFocus
                returnKeyType="search"
                onSubmitEditing={() => void lookup(code)}
                style={[styles.input, { borderColor: c.borderStrong, color: c.text, backgroundColor: c.bg }]}
              />
              {env.demo ? (
                <Press onPress={() => setCode(finding ? 'Marcus' : 'EZR-8KQ2M')} style={{ minHeight: 32, justifyContent: 'center' }}>
                  <Txt variant="caption" color="primaryInk">
                    Fill in {finding ? '“Marcus”' : 'EZR-8KQ2M (Ana Lima)'}
                  </Txt>
                </Press>
              ) : null}
              <Button label="Find booking" loading={find.isPending || checkIn.isPending} disabled={!code.trim()} onPress={() => void lookup(code)} />
              {!finding ? (
                <Press onPress={() => setManual(false)} style={styles.link}>
                  <ScanLine size={16} color={c.primaryInk} />
                  <Txt variant="label" color="primaryInk">
                    Scan with camera
                  </Txt>
                </Press>
              ) : null}
            </View>
          ) : (
            <Press onPress={() => setManual(true)} style={styles.link}>
              <Keyboard size={16} color={c.primaryInk} />
              <Txt variant="label" color="primaryInk">
                Enter reference manually
              </Txt>
            </Press>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ResultView({
  result,
  finding,
  onNext,
  onUndo,
  onOpen,
}: {
  result: Result;
  finding: boolean;
  onNext: () => void;
  onUndo: (b: Booking) => void;
  onOpen: (b: Booking) => void;
}) {
  const { c } = useTheme();
  if (result.kind === 'missing') {
    return (
      <View style={{ gap: 16 }}>
        <Headline tone="danger" overline="Not found" title="No matching booking" />
        <Txt variant="body" color="muted" numberOfLines={2}>
          {result.code}
        </Txt>
        <Button label={finding ? 'Try again' : 'Scan again'} onPress={onNext} />
      </View>
    );
  }
  const b = result.booking;
  const unsigned = b.participants.filter((p) => !p.waiverSigned);
  const warnings: string[] = [];
  if (unsigned.length) warnings.push(unsigned.length === 1 ? `${unsigned[0].name} hasn’t signed a waiver` : `${unsigned.length} unsigned waivers`);
  if (b.balanceDue > 0) warnings.push(`${moneyExact(b.balanceDue)} balance due`);

  if (result.kind === 'wrong_departure') {
    return (
      <View style={{ gap: 16 }}>
        <Headline tone="warn" overline="Wrong departure" title={`${b.guestName} × ${b.party}`} />
        <Txt variant="body" color="text2">
          Booked for {b.activityName}, {whenLabel(b.startsAt)}
        </Txt>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button label="Scan next" variant="secondary" style={{ flex: 1 }} onPress={onNext} />
          <Button label="Open booking" style={{ flex: 1.4 }} onPress={() => onOpen(b)} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }}>
      {result.kind === 'found' ? (
        <Headline tone="primary" overline={`${b.activityName} · ${whenLabel(b.startsAt)}`} title={`${b.guestName} × ${b.party}`} />
      ) : (
        <Headline
          tone={result.wasHere ? 'warn' : 'success'}
          overline={result.wasHere ? 'Already checked in' : 'Checked in'}
          title={`${b.guestName} × ${b.party}`}
        />
      )}
      {warnings.map((w) => (
        <View key={w} style={[styles.warn, { backgroundColor: c.warnSoft }]}>
          <TriangleAlert size={18} color={c.warnText} />
          <Txt variant="bodyStrong" color="warnText" style={{ flex: 1 }}>
            {w}
          </Txt>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {result.kind === 'checked_in' && !result.wasHere ? (
          <Button label="Undo" variant="secondary" style={{ flex: 1 }} onPress={() => onUndo(b)} />
        ) : (
          <Button label="Open booking" variant="secondary" style={{ flex: 1 }} onPress={() => onOpen(b)} />
        )}
        <Button label={finding ? 'Open booking' : 'Scan next'} style={{ flex: 1.5 }} onPress={finding ? () => onOpen(b) : onNext} />
      </View>
    </View>
  );
}

function Headline({ tone, overline, title }: { tone: 'success' | 'warn' | 'danger' | 'primary'; overline: string; title: string }) {
  const { c } = useTheme();
  const bg = { success: c.successFill, warn: c.warnFill, danger: c.dangerFill, primary: c.primary }[tone];
  const fg = { success: 'successText', warn: 'warnText', danger: 'dangerText', primary: 'primaryInk' }[tone] as 'successText';
  const Icon = tone === 'success' ? Check : tone === 'primary' ? ScanLine : TriangleAlert;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }} accessibilityLiveRegion="polite">
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={26} color="#FFFFFF" strokeWidth={2.6} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="overline" color={fg} numberOfLines={1}>
          {overline}
        </Txt>
        <Txt variant="title2" numberOfLines={1}>
          {title}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 2 },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: 32, gap: 16, alignItems: 'center', paddingBottom: 160 },
  permIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  manualHint: { position: 'absolute', top: 200, left: 40, right: 40, alignItems: 'center', gap: 16 },
  finderWrap: { position: 'absolute', top: 150, left: 0, right: 0, alignItems: 'center', gap: 24 },
  finder: { width: 250, height: 250 },
  corner: { position: 'absolute', width: 48, height: 48, borderColor: '#FFFFFF' },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 20, paddingTop: 10, gap: 16 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  input: { height: 56, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, ...fonts.semibold, fontSize: 18, letterSpacing: 1 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  warn: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 12 },
});

import React, { useRef } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format, subDays } from 'date-fns';
import { useCheckInsQuery, useNothingSpentMutation } from '../../state/queries';
import { Button, IconButton, RollingNumber, Row, Screen, T, usePalette } from '../../ui';
import { Flower, Garland } from '../../ui/Garland';
import { haptics } from '../../ui/haptics';
import { sharePicture } from '../../ui/sharePicture';
import { useSnackbar } from '../../ui/Snackbar';
import { lastSevenDays, REST_DAYS_PER_MONTH, streakInfo } from '../../utils/streak';

const FULL = 30;
const OPENING = 1000; // the last flower of a full garland starts within a second

/** Thirty places, one for each day of the garland being made now. */
const FullGarland = ({ length }: { length: number }) => {
  const palette = usePalette();
  const open = length > 0 && length % FULL === 0 ? FULL : length % FULL;
  return (
    <View accessible accessibilityLabel={`${open} of ${FULL} flowers`} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
      {Array.from({ length: FULL }, (_, index) => (
        <View key={index} style={{ width: '10%', height: 28, alignItems: 'center', justifyContent: 'center' }}>
          {index < open ? <Flower size={28} delay={(index / FULL) * (OPENING - 480)} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: palette.cord }} />}
        </View>
      ))}
    </View>
  );
};

/** What keeps the garland growing, said before anyone needs to know it. */
export const StreakScreen = () => {
  const navigation = useNavigation();
  const palette = usePalette();
  const showMessage = useSnackbar();
  const { data: checkIns = [] } = useCheckInsQuery();
  const { mutate: logNothingSpent } = useNothingSpentMutation();
  const picture = useRef<View>(null);

  const now = new Date();
  const { length, isTodayDone, restLeft } = streakInfo(checkIns, now);
  const week = lastSevenDays(checkIns, now);
  const days = new Set(checkIns).size;
  const isFull = length > 0 && length % FULL === 0;
  const toGo = FULL - (length % FULL);
  const isStartingAgain = length === 0 && days > 0;
  const ink = palette.onMarigold;
  const dayWord = length === 1 ? 'day' : 'days';

  const share = () => sharePicture(picture, 'Share your garland').catch(() => showMessage({ text: 'The picture could not be made. Try again.' }));
  const header = (
    <>
      <IconButton icon="arrow-left" label="Back" color={ink} onPress={() => navigation.goBack()} />
      <View accessible accessibilityRole="header" accessibilityLabel={`${length} ${dayWord} of knowing where it went`}>
        <RollingNumber size={88} weight={800} color={ink} value={length} format={(value) => String(Math.round(value))} style={{ lineHeight: 88, letterSpacing: -3, marginLeft: -4 }} />
        <T size={22} weight={700} color={ink}>{isStartingAgain ? `Your ${days} ${days === 1 ? 'day is' : 'days are'} saved here. Start again today.` : `${dayWord} of knowing where it went`}</T>
      </View>
    </>
  );
  const garland = (
    <View style={{ marginTop: 0 }}>
      <Garland days={week} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: '7%', marginTop: -4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {week.map((_, index) => <T key={index} size={14} weight={index === 6 ? 700 : 500} color={palette.muted} style={{ width: 24, textAlign: 'center' }}>{format(subDays(now, 6 - index), 'EEEEE')}</T>)}
      </View>
    </View>
  );
  return (
    <Screen header={header} headerTone="marigold" belowHeader={garland} footer={length > 0 ? <Button kind="strong" label="Share my garland" onPress={share} /> : undefined}>
      <View style={{ gap: 20 }}>
        {!isTodayDone && <Button kind="marigold" label="I spent nothing today" onPress={() => { haptics.saved(); logNothingSpent(); }} />}
        <View style={{ gap: 4, padding: 16, borderRadius: 16, backgroundColor: palette.soft }}>
          <T size={18} weight={700}>A flower for every day you check in</T>
          <T>Log a spend, tap "I spent nothing today", or mark a bill paid. Spending money never breaks it.</T>
        </View>
        <View>
          <Row title="Rest days left this month" detail="A missed day uses one, and the streak goes on" amount={`${restLeft} of ${REST_DAYS_PER_MONTH}`} />
          <Row title={isFull ? 'Full garland' : `Full garland at ${FULL} days`} amount={isFull ? `${length / FULL} made` : `${toGo} to go`} isLast />
        </View>
        <FullGarland length={length} />
      </View>

      <View style={{ position: 'absolute', left: -2000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={picture} collapsable={false} style={{ width: 360, backgroundColor: palette.marigold }}>
          <View style={{ padding: 32, paddingBottom: 20 }}>
            <T size={88} weight={800} color={ink} allowFontScaling={false} style={{ lineHeight: 88 }}>{length}</T>
            <T size={22} weight={700} color={ink} allowFontScaling={false}>{dayWord} of knowing where my money went</T>
          </View>
          <View style={{ backgroundColor: '#FFFFFF', paddingBottom: 24 }}><Garland days={week} /></View>
        </View>
      </View>
    </Screen>
  );
};

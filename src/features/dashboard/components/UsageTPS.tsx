import { useTranslation } from 'react-i18next';
import { InfoTip } from '@/components/ui/Tooltip';
import { useUsageTPS } from '../hooks/useUsageTPS';
import styles from './UsageTPS.module.scss';

export function UsageTPS({ refreshSignal }: { refreshSignal: number }) {
  const { t, i18n } = useTranslation();
  const { live, daily } = useUsageTPS(refreshSignal);
  const liveData = live && 'data' in live ? live.data : null;
  const days = daily && 'data' in daily ? daily.data : null;
  const scale = Math.max(0, ...(days ?? []).map((day) => day.tps ?? 0));
  const rateFormat = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    month: 'numeric',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const renderRate = (rate: number) =>
    rate < 0.1 ? `<${rateFormat.format(0.1)}` : rateFormat.format(rate);
  const liveRate = liveData?.recordingEnabled ? liveData.point.tps : null;
  const liveHint =
    live && 'error' in live
      ? t(`dashboard_tps.${live.error}`)
      : liveData && !liveData.recordingEnabled
        ? t('dashboard_tps.recording_disabled')
        : liveRate === null
          ? liveData
            ? t('dashboard_tps.empty')
            : t('common.loading')
          : t('dashboard_tps.samples', {
              value: liveData?.point.samples.toLocaleString(i18n.resolvedLanguage),
            });

  return (
    <section className={styles.section} aria-labelledby="dashboard-tps-title">
      <div className={styles.heading}>
        <h2 id="dashboard-tps-title">{t('dashboard_tps.title')}</h2>
        <InfoTip label={t('dashboard_tps.title')} content={t('dashboard_tps.definition')} />
      </div>
      <div className={styles.metrics}>
        <div className={styles.live}>
          <h3>{t('dashboard_tps.live')}</h3>
          <div className={styles.rate}>
            <strong>{liveRate === null ? '—' : renderRate(liveRate)}</strong>
            <span>TPS</span>
          </div>
          <p className={styles.hint}>{liveHint}</p>
        </div>

        <div className={styles.daily}>
          <h3>{t('dashboard_tps.daily')}</h3>
          {days ? (
            <ol className={styles.chart} aria-label={t('dashboard_tps.daily')}>
              {days.map((day) => (
                <li
                  key={day.date}
                  className={styles.day}
                  title={t('dashboard_tps.samples', { value: day.samples })}
                >
                  <span className={styles.value}>
                    {day.tps === null ? '—' : renderRate(day.tps)}
                  </span>
                  <span className={styles.track} aria-hidden="true">
                    {day.tps === null ? (
                      <span className={styles.gap} />
                    ) : (
                      <span
                        className={styles.bar}
                        style={{ height: `${(day.tps / scale) * 100}%` }}
                      />
                    )}
                  </span>
                  <time dateTime={day.date}>{dateFormat.format(new Date(day.date))}</time>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.hint}>
              {daily && 'error' in daily ? t(`dashboard_tps.${daily.error}`) : t('common.loading')}
            </p>
          )}
        </div>
      </div>
      {liveData?.recordingEnabled && liveData.models.length > 0 && (
        <div className={styles.models}>
          {liveData.models.map((row) => (
            <div key={row.model}>
              <span>{row.model}</span>
              <strong>{row.tps === null ? '—' : renderRate(row.tps)} TPS</strong>
              <span>{t('dashboard_tps.samples', { value: row.samples })}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

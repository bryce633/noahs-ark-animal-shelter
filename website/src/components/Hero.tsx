import styles from './Hero.module.css';

type HeroProps = {
  title: string;
  subtitle: string;
  badge?: string;
  image?: string | null; // background photo; the standard banner when not set
  children?: React.ReactNode;
};

export default function Hero({ title, subtitle, badge, image, children }: HeroProps) {
  const style = image ? ({ '--hero-image': `url(${JSON.stringify(image)})` } as React.CSSProperties) : undefined;

  return (
    <section className={styles.hero} style={style}>
      <div className={`container ${styles.inner}`}>
        {badge && <span className="badge">{badge}</span>}
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </section>
  );
}

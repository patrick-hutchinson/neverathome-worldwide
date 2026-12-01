import Link from "next/link";
import { motion } from "framer-motion";

import styles from "./Menu.module.css";

const Menu = ({
  currentPhaseLabel = null,
  email = null,
  navLinks = [],
  onApplyClick = null,
  onContactClick = null,
  onSpacingDebugToggle = null,
  showSpacingDebug = true,
}) => {
  const infoLink = navLinks.find((link) => link.href === "/info");
  const juryLink = navLinks.find((link) => link.href === "/jury");
  const destinationsLink = navLinks.find((link) => link.href === "/destinations");

  return (
    <motion.div
      className={styles.menu}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: "easeInOut" }}
    >
      <nav className={styles.nav} typo="h2 compensate">
        <div className={styles.topSection}>
          {currentPhaseLabel ? <Link href="/">{currentPhaseLabel}</Link> : null}
          {/* <CountdownText className={styles.countdown} deadline={infoLink?.deadline} hideSeconds /> */}
        </div>

        <div className={styles.bottomSection}>
          {infoLink ? <Link href={infoLink.href}>{infoLink.label}</Link> : null}
          {juryLink ? <Link href={juryLink.href}>{juryLink.label}</Link> : null}
          {destinationsLink ? <Link href={destinationsLink.href}>{destinationsLink.label}</Link> : null}
          <br />

          <Link href="/about">About</Link>
          <a data-manual-navigation href="/about" onClick={onContactClick}>
            Contact
          </a>

          <br />
          {email && onApplyClick ? (
            <button
              className={styles.menuAction}
              onClick={onApplyClick}
              type="button"
            >
              Apply
            </button>
          ) : (
            <span>Contact</span>
          )}
          {showSpacingDebug ? (
            <button className={styles.debugButton} type="button" onClick={onSpacingDebugToggle}>
              Spacing Debug
            </button>
          ) : null}
        </div>
      </nav>
    </motion.div>
  );
};

export default Menu;

import Link from 'next/link';
import Image from 'next/image';
import styles from './product.module.css';

export default function HomePage() {
  return <main id="main-content" className={styles.page}>
    <header className={styles.bar}><Link href="/" aria-label="CapstoneX home"><Image src="/logo-full.png" width={148} height={42} alt="CapstoneX" priority/></Link>
      <nav aria-label="Product"><a href="#walkthrough">Walkthrough</a><Link href="/login">Sign in</Link></nav></header>
    <div className={styles.spread}>
      <section className={styles.intro}><h1>The academic<br/><em>project record.</em></h1>
        <p>CapstoneX brings student teams, mentors and academic administrators into one project workspace, from the first proposal to the published result.</p>
        <Link className={styles.primary} href="/login">Open your workspace <span aria-hidden="true">↗</span></Link></section>
      <figure className={styles.figure}><Image src="/tour/project-workspace.png" width={1280} height={800} alt="Student project workspace showing a scheduled review and a published group result"/>
        <figcaption>Student project record from the isolated demonstration workspace.</figcaption></figure>
    </div>
    <section id="walkthrough" className={styles.walk}><div><h2>Follow a result<br/>through review.</h2>
      <p>A mentor scores a final evaluation against a saved rubric. An administrator publishes the result. The student then opens the released mark in the project workspace.</p>
      <p className={styles.note}>Recorded with test accounts and a local PostgreSQL database.</p></div>
      <video controls preload="metadata" playsInline aria-label="Silent walkthrough of scoring, publication and student access"><source src="/tour/assessment-walkthrough.webm" type="video/webm"/></video>
    </section>
  </main>;
}

import about from '../../shared/about.json';
import { useLocalization } from '../i18n/Localization';

export function AboutNotepad() {
  const { language } = useLocalization();
  const content = about[language];
  return (
    <details className="about-notepad">
      <summary>{content.title}</summary>
      <p>{content.intro}</p>
      {content.sections.map((section) => (
        <section key={section.title}>
          <h3>{section.title}</h3>
          <p>{section.text}</p>
        </section>
      ))}
      <p>
        <a href="https://github.com/Mauvemau/Kanso-Notepad" target="_blank" rel="noopener noreferrer">
          {content.repository}
        </a>
      </p>
    </details>
  );
}

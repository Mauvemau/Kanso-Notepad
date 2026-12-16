import { useLocalization } from '../i18n/Localization';
import './KansoToolNavigation.css';

type Tool = 'notepad' | 'mydictionary';

export function KansoToolNavigation({ active }: { active: Tool }) {
  const { language } = useLocalization();
  const suffix = language === 'en' ? '' : `${language}/`;
  const tools = [
    { id: 'notepad', label: 'Notepad', href: new URL(suffix || './', document.baseURI).href },
    {
      id: 'mydictionary',
      label: 'MyDictionary',
      href: new URL(`mydictionary/${suffix}`, document.baseURI).href,
    },
  ];
  return (
    <div className="kanso-tool-navigation" role="navigation" aria-label="Kanso">
      <div className="kanso-tool-links">
        {tools.map((tool) => (
          <a key={tool.id} href={tool.href} aria-current={active === tool.id ? 'page' : undefined}>
            {tool.label}
          </a>
        ))}
      </div>
      <select
        className="kanso-tool-select"
        aria-label="Kanso"
        value={active}
        onChange={(event) => {
          const tool = tools.find((item) => item.id === event.target.value);
          if (tool) location.assign(tool.href);
        }}
      >
        {tools.map((tool) => (
          <option key={tool.id} value={tool.id}>
            {tool.label}
          </option>
        ))}
      </select>
    </div>
  );
}

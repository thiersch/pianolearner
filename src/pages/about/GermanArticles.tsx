import { Sizer } from '@/components'
import { assetUrl } from '@/utils/assetUrl'
import { AboutLink, Article, CaptionedImage, SongCredits } from './components'

export const GERMAN_HEADERS = [
  'Was ist das?',
  'Erste Schritte',
  'Musikauswahl',
  'Browser',
  'Pläne',
  'Rückmeldung',
  'Empfehlungen',
  'Quellen',
]

const [WHAT, START, MUSIC, BROWSERS, ROADMAP, FEEDBACK, PRODUCTS, CREDITS] = GERMAN_HEADERS

/** The same articles as in English. */
export function GermanArticles() {
  return (
    <>
      <Article
        header={WHAT}
        first="Sightread ist eine kostenlose, quelloffene Web-App zum Klavierlernen."
      >
        <p>
          Sightread eignet sich gut für Anfänger: Du kannst Lieder spielen, ohne Noten lesen zu
          müssen. Die Ansicht <span className="italic">Fallende Noten</span> zeigt ein Lied
          anschaulich, ähnlich wie Rhythmusspiele wie Guitar Hero.
        </p>
        <Sizer height={8} />
        <CaptionedImage
          src={assetUrl('/images/mode_falling_notes_screenshot.png')}
          caption="Fallende Noten mit Notennamen"
          height={1628}
          width={1636}
          fetchPriority="high"
        />
        <Sizer height={24} />
        <p>
          Wer Noten lesen lernen möchte, findet die Ansicht{' '}
          <span className="italic">Laufende Noten (Beta)</span>. Sie liegt auf halbem Weg zwischen
          den einfachen fallenden Noten und einem vollständigen Notenblatt. Die Noten stehen im
          Notensystem, aber der Rhythmus ist vereinfacht: Statt verschiedener Notenwerte zeigt ein
          Balken, wie lange eine Note dauert. Auch die Tonart kannst du hier frei wählen.
          Voreingestellt ist die ursprüngliche Tonart des Liedes.
        </p>
        <Sizer height={8} />
        <CaptionedImage
          src={assetUrl('/images/mode_sheet_hero_screenshot.png')}
          width={1980}
          height={1148}
          caption="Laufende Noten (Beta) mit Notennamen"
        />
      </Article>

      <Article
        header={START}
        first="Schließ ein Keyboard an. Beginne langsam. Steigere nach und nach das Tempo."
      >
        <p>
          Lerne bei einem neuen Lied zuerst die linke und die rechte Hand einzeln. Verringere dabei
          das Tempo um mindestens die Hälfte. Es hilft viel mehr, mit guter Haltung die richtigen
          Tasten zu treffen und langsam schneller zu werden, als hektisch in vollem Tempo zu üben
          und sich Fehler anzugewöhnen. Das gilt besonders, wenn beide Hände zusammenkommen.
        </p>
        <p>
          Mit einem MIDI-Keyboard kannst du den <span className="italic">Wartemodus</span>{' '}
          einschalten: Das Lied geht erst weiter, wenn du die richtige Taste drückst.
        </p>
        <p>
          Am besten ergänzt Sightread einen Klavierunterricht. Mit fallenden Noten hast du auch mit
          wenig Erfahrung Spaß, aber sie ersetzen keine Ausbildung. Wer auch Musiktheorie lernt,
          versteht Musik umfassender als jemand, der nur Lieder einübt.
        </p>
      </Article>

      <Article
        header={MUSIC}
        first="Die Musik in Sightread kommt aus zwei Quellen: mitgelieferte Lieder und deine eigenen Dateien."
      >
        <p>Sightread enthält gemeinfreie Musik.</p>
        <p>
          Eigene MIDI-Dateien kannst du direkt in Sightread laden. Sie werden im Speicher des
          Browsers abgelegt.
        </p>
      </Article>

      <Article
        header={BROWSERS}
        first="Sightread funktioniert mit den neuesten Versionen von Chrome und Firefox."
      >
        <p>
          Unter iOS und in Safari lässt sich kein MIDI-Keyboard anschließen. Apple unterstützt die
          WebMIDI-Schnittstelle nicht und{' '}
          <AboutLink to="https://css-tricks.com/ios-browser-choice/">schreibt</AboutLink> auf
          iOS-Geräten allen Browsern die eigene Technik vor.
        </p>
      </Article>

      <Article header={ROADMAP}>
        <p>Wir haben viele Ideen. Das planen wir für künftige Versionen:</p>
        <ul className="list-disc px-12">
          <li>iOS-App</li>
          <li>MusicXML-Dateien laden und als vollständiges Notenblatt anzeigen</li>
          <li>Fortschritt und Bewertung von Liedern, um Verbesserungen zu sehen</li>
          <li>Lieder automatisch leichter oder schwerer machen</li>
          <li>Im freien Spiel aufnehmen und die Aufnahme als Link teilen</li>
          <li>Kleine Übungen und Spiele</li>
        </ul>
      </Article>

      <Article header={FEEDBACK}>
        <p>
          Hast du einen Fehler gefunden oder wünschst dir eine Funktion? Melde es auf{' '}
          <AboutLink to="https://github.com/sightread/sightread/issues">GitHub</AboutLink> oder
          schreib eine <AboutLink to="mailto:sightreadllc@gmail.com">E-Mail</AboutLink>.
        </p>
      </Article>

      <Article header={PRODUCTS} first="Du suchst ein Keyboard, das mit Sightread funktioniert?">
        <p>
          Sightread braucht ein Keyboard mit MIDI-Ausgang, meist über USB oder Bluetooth. Wir
          empfehlen USB, weil es auf kurze Verzögerungen ankommt.
        </p>
        <ol className="ml-8 list-disc">
          <li>
            <b>Für den Einstieg:</b> Das{' '}
            <AboutLink to="https://www.amazon.com/Casio-61-Key-Portable-Keyboard-LK-S250/dp/B07WK7F7BF?ref_=ast_sto_dp&amp;th=1&_encoding=UTF8&tag=sightread-20&linkCode=ur2&linkId=19d0e41a202a32254091e6bafcae1b13&camp=1789&creative=9325">
              Casio Casiotone LK-S250
            </AboutLink>{' '}
            hat 66 Leuchttasten, die beim Lernen helfen können.
          </li>
          <li>
            <b>Für Fortgeschrittene:</b> Das{' '}
            <AboutLink to="https://www.amazon.com/Roland-keys-Digital-Piano-GO-88P/dp/B07M9WFSTK?th=1&_encoding=UTF8&tag=sightread-20&linkCode=ur2&linkId=1318072a32a3ea63d98c4567c2ed3098&camp=1789&creative=9325">
              Roland GO:Piano
            </AboutLink>{' '}
            hat alle 88 Tasten und lässt sich über Bluetooth und USB verbinden. Es klingt
            hervorragend, und wir benutzen es selbst.
          </li>
        </ol>
        <p>
          Das sind Affiliate-Links, wir verdienen also an Käufen. Das ist unsere einzige Einnahme.
          Wir suchen nach dauerhaften Wegen, die weitere Entwicklung zu finanzieren.
        </p>
      </Article>

      <Article header={CREDITS}>
        <p>
          Einige Noten und Arrangements auf dieser Seite beruhen auf Partituren, die auf{' '}
          <AboutLink to="https://musescore.com">MuseScore</AboutLink> unter
          Creative-Commons-Lizenzen geteilt wurden.
        </p>
        <p>
          Wir danken allen Beteiligten. Hier sind die Links zu MuseScore und den jeweiligen
          Lizenzen. Die ursprünglichen Arrangements wurden nicht verändert. Lieder ohne Link zu
          MuseScore wurden für diese App gesetzt.
        </p>
        <SongCredits source="Quelle" license="Lizenz" />
      </Article>
    </>
  )
}

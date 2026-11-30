# Datenschutzerklärung

Stand: [DATUM]

## 1. Verantwortlicher

[NAME DES BETREIBERS]
[STRASSE UND HAUSNUMMER]
[PLZ UND ORT], [LAND]
E-Mail: [KONTAKT-E-MAIL FÜR DATENSCHUTZANFRAGEN]

## 2. Was dieser Dienst macht

Foodlog I/O ist ein Tagebuch, in dem du Essen, Getränke, Symptome, Stuhlkonsistenz, Medikamente, Schlaf und Stress festhältst. Es hilft dir, Muster zu erkennen, zum Beispiel mögliche Unverträglichkeiten. Die Auswertungen sind Hinweise und keine ärztliche Diagnose.

## 3. Welche Daten wir verarbeiten und warum

**Kontodaten** (Name, E-Mail-Adresse, Passwort-Hash, Sprache, Zeitzone, Avatar). Wir brauchen sie, um dein Konto bereitzustellen. Rechtsgrundlage: Vertragserfüllung, Art. 6 Abs. 1 lit. b DSGVO. Passwörter werden nur als gesalzener Argon2-Hash gespeichert.

**Tagebuch- und Gesundheitsdaten** (Einträge, Zutaten, Symptome, Stuhlgang, Medikamente, Schlaf- und Stresseinträge, Notizen, Vorlagen). Das sind Gesundheitsdaten und damit besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO. Wir verarbeiten sie ausschließlich, um das Tagebuch und die von dir genutzte Auswertung bereitzustellen. Rechtsgrundlage: deine ausdrückliche Einwilligung, Art. 9 Abs. 2 lit. a DSGVO, die du bei der Registrierung erteilst. Du kannst sie jederzeit widerrufen, indem du dein Konto löschst.

**Technische Daten.** Der Server verarbeitet vorübergehend deine IP-Adresse und Anfragedaten, um den Dienst auszuliefern und vor Missbrauch zu schützen. [SPEICHERDAUER DER SERVER-LOGS BESCHREIBEN, Z. B.: Logdateien werden nach 14 Tagen gelöscht.] Rechtsgrundlage: berechtigtes Interesse an einem sicheren Betrieb, Art. 6 Abs. 1 lit. f DSGVO.

**Cookies.** Wir setzen nur technisch notwendige Cookies: `foodlog_session` hält dich angemeldet, und während du dich mit zweitem Faktor oder Passkey anmeldest, verbindet ein kurzlebiger Cookie (`foodlog_mfa`, `foodlog_webauthn`) die Schritte. Sie dienen nicht dem Tracking. Wir nutzen keine Analyse- und keine Werbedienste.

**Zweiter Faktor und Passkeys.** Wenn du sie einschaltest, speichern wir das Geheimnis deiner Authenticator-App (verschlüsselt), den öffentlichen Schlüssel und den Namen jedes Passkeys samt Datum des Hinzufügens und der letzten Nutzung sowie Hashes deiner Wiederherstellungscodes. Der private Schlüssel eines Passkeys verlässt dein Gerät oder deinen Passwortmanager nie. Biometrische Daten verarbeiten wir nicht. Rechtsgrundlage: unser und dein berechtigtes Interesse an der Absicherung deines Kontos, Art. 6 Abs. 1 lit. f DSGVO.

**E-Mails.** Wir senden E-Mails, die für dein Konto nötig sind (Bestätigung, Passwort zurücksetzen, E-Mail-Änderung, Einladungen). Sie werden über [NAME DES MAILSERVERS ODER ANBIETERS] versendet.

**Kontaktformular.** Wenn du uns über das Kontaktformular schreibst, verarbeiten wir deinen Namen, deine E-Mail-Adresse und deine Nachricht, um sie zu beantworten. Die Angaben werden per E-Mail an unser Postfach gesendet und nicht in der Anwendung gespeichert. [AUFBEWAHRUNGSDAUER DER ANFRAGEN, Z. B.: Wir löschen die Anfrage sechs Monate nach Abschluss der Bearbeitung.] Rechtsgrundlage: berechtigtes Interesse an der Beantwortung von Anfragen, Art. 6 Abs. 1 lit. f DSGVO, bei vertragsbezogenen Anfragen Art. 6 Abs. 1 lit. b DSGVO.

## 4. Optionale Dienste

**Anmeldung mit Google.** Wenn du sie wählst, wirst du zu Google weitergeleitet. Google teilt uns deine E-Mail-Adresse, deinen Namen und die Bestätigung der Adresse mit. Für die Verarbeitung durch Google gilt dessen Datenschutzerklärung.

**Barcode-Suche.** Wenn du einen Barcode nachschlägst, fragt unser Server die Produktdatenbank Open Food Facts (ein Projekt der gemeinnützigen Organisation Open Food Facts mit Sitz in Frankreich) nach dem Produkt. Übermittelt werden nur die Barcode-Nummer und die Adresse unseres Servers, nichts, was dich identifiziert. Die Produktdaten werden unter der Open Database License genutzt. Name, Zutaten und Allergene des Produkts werden dir angezeigt und nur gespeichert, wenn du sie einer Mahlzeit hinzufügst.

**Foto-Erkennung.** Die Foto-Erkennung ist optional und setzt die KI-Einstellungen und deinen eigenen API-Key voraus. Wenn du ein Foto auswählst und die Erkennung startest, wird das Foto verkleinert, von Metadaten wie dem Standort befreit und an den gewählten Anbieter (Anthropic oder OpenAI) gesendet, der Zutaten vorschlägt. Wir speichern das Foto nicht. Ein Foto kann mehr zeigen, als du beabsichtigst, zum Beispiel Personen oder Dokumente. Rechtsgrundlage: deine ausdrückliche Einwilligung, Art. 9 Abs. 2 lit. a DSGVO, die du gesondert für Fotos in den KI-Einstellungen erteilst und dort widerrufen kannst. Der Anbieter verarbeitet das Foto nach seinen eigenen Bedingungen, zur Übermittlung in die USA siehe die KI-Auswertung oben.

**KI-Auswertung.** Die KI-Auswertung ist optional und läuft nur, wenn du sie startest. Du brauchst dafür einen eigenen API-Key von Anthropic oder OpenAI. Beim Start erhält der gewählte Anbieter eine Zusammenfassung des von dir gewählten Zeitraums: Tagebucheinträge (Art, Zeit, Bezeichnung, Zutaten, Symptom, Stärke, Stuhltyp und, falls du sie einträgst, Schlafdauer und -qualität sowie Stressstufe) und die statistische Voranalyse. Name, E-Mail-Adresse und Notizen werden nicht gesendet. Vor dem Senden kannst du genau sehen, welche Daten übermittelt werden. Rechtsgrundlage: deine ausdrückliche Einwilligung, Art. 9 Abs. 2 lit. a DSGVO, die du gesondert in den KI-Einstellungen erteilst und dort widerrufen kannst. Dein API-Key wird verschlüsselt gespeichert und nur für deine Anfragen verwendet. Der Anbieter verarbeitet die Daten nach seinen eigenen Bedingungen (Anthropic PBC und OpenAI, beide mit Sitz in den USA). Die Übermittlung in die USA stützt sich auf [RECHTSGRUNDLAGE, Z. B. EU-US DATA PRIVACY FRAMEWORK ODER STANDARDVERTRAGSKLAUSELN, ZU PRÜFEN]. Bei OpenAI fordern wir an, dass die Daten nicht gespeichert werden. Bitte lies auch die Datenschutzerklärungen der Anbieter.

## 5. Wie lange wir Daten speichern

- Konto, Tagebuchdaten und Einstellungen: bis du dein Konto löschst. Das Löschen entfernt sie sofort und endgültig.
- Bestätigungs- und Passwort-Links: werden 7 Tage nach Ablauf oder Verwendung entfernt.
- Unfertige Anmeldungen mit zweitem Faktor und Passkey-Anfragen: fünf Minuten gültig, werden von der täglichen Bereinigung entfernt.
- Zähler für fehlgeschlagene Anmeldungen (ein Hashwert der E-Mail-Adresse und eine Zahl): werden spätestens nach 24 Stunden entfernt.
- Einladungen: die eingeladene E-Mail-Adresse wird 7 Tage nach Verwendung oder Ablauf der Einladung entfernt, die Einladung selbst nach 90 Tagen gelöscht.
- Administrationsprotokoll (wer hat was geändert): 12 Monate. Es verweist auf Konten über eine interne ID, nicht über Name oder E-Mail.
- Sicherungskopien: [SICHERUNGEN BESCHREIBEN, Z. B.: verschlüsselte Sicherungen werden 30 Tage aufbewahrt, gelöschte Daten können bis dahin dort noch enthalten sein].

## 6. Wer Daten erhält

- Hosting: [HOSTING-ANBIETER UND STANDORT].
- E-Mail-Versand: [MAIL-ANBIETER, FALLS VORHANDEN].
- Google, Anthropic, OpenAI oder Open Food Facts nur, wenn du die oben beschriebenen optionalen Dienste nutzt.

Wir verkaufen keine Daten und geben sie nicht zu Werbezwecken weiter.

## 7. Deine Rechte

Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. In deinem Profil kannst du alle Daten als JSON-Datei herunterladen und dein Konto löschen. Einwilligungen kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Außerdem hast du das Recht, dich bei einer Aufsichtsbehörde zu beschweren, zum Beispiel bei der für [DEIN BUNDESLAND ODER LAND] zuständigen Behörde.

Für Anfragen schreibe an [KONTAKT-E-MAIL FÜR DATENSCHUTZANFRAGEN].

## 8. Sicherheit

Die Verbindung ist per TLS verschlüsselt. Passwörter werden mit Argon2 gehasht. API-Keys für die KI-Auswertung werden verschlüsselt gespeichert. Der Zugriff auf die Administration ist auf wenige Personen beschränkt und wird protokolliert.

## 9. Änderungen

Wir passen diese Erklärung an, wenn sich der Dienst ändert. Das Datum oben zeigt den aktuellen Stand.

/**
 * The command that copies the files of a project into a folder of the learner's:
 * `boussole project <subject> <folder>`, with the language of the step when the track has several
 * versions, so that the files come from the version the learner reads.
 */
export function projectCommand(subject: string, folder: string, lang: string, languages: string[]): string {
  const version = languages.length > 1 ? ` --lang ${lang}` : '';
  return `boussole project ${subject} ${folder}${version}`;
}

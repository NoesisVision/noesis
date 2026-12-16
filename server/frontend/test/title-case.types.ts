import { titleCase, type TitleCase } from '../src/shared/ui/title-case';

export function checkTitleCase() {
  const one: 'Aggregate' = titleCase('aggregate');
  const shouted: 'Domain Event' = titleCase('DOMAIN EVENT');
  const under: 'Application_Service' = titleCase('application_service');
  const both: 'Foo_Bar Baz' = titleCase('foo_BAR baz');
  const none: '' = titleCase('');
  const named: TitleCase<'domain_event'> = 'Domain_Event';
  const unknown: string = titleCase('aggregate' as string);
  const compared: boolean = unknown === 'Aggregate';
  void compared;
  void [one, shouted, under, both, none, named, unknown];

  // @ts-expect-error The word is titled, not handed back as it came.
  const untitled: 'aggregate' = titleCase('aggregate');
  // @ts-expect-error A break makes the word after it a word of its own.
  const halfTitled: TitleCase<'application_service'> = 'Application_service';
  void [untitled, halfTitled];
}

export const el = <E extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<E>(selector)!;
export const act = (action: string) => el<HTMLButtonElement>('[data-action="' + action + '"]');

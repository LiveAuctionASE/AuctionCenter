export function textValue(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim();
}
export function passwordValue(data: FormData, name = 'password') {
  return String(data.get(name) ?? '');
}
export function requiredValue(data: FormData, name: string) {
  return textValue(data, name) ? undefined : 'This field is required.';
}

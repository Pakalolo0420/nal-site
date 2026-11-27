export const SITE = {
  name: 'Nashville Apartment Locator',
  live: 'https://findyournashvilleapartment.com',
  // TEST build: form posts tagged source=TEST (Make 4974723 routes these to Blocked Form Submissions, never Leads)
  test: (process.env.NAL_TEST ?? '1') === '1',
  hook: 'https://hook.us1.make.com/wjg8aao8ouwrbqkul5xz3ao8lhdicdpo',
  headshot: 'https://pakalolo0420.github.io/nal-deals/site/andres-headshot.jpg',
};
export const B = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (p) => B + p;
export const money = (n) => '$' + Number(n).toLocaleString('en-US');

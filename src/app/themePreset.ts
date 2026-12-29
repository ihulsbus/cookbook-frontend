import { definePreset } from "@primeuix/themes";
import Aura from '@primeuix/themes/aura-compat';

// Aura's red, yellow and green text is too pale to read on a light background:
// these shades reach a contrast of at least 4.5:1.
const statusText = {
  error: { color: 'light-dark({red.700}, {red.500})' },
  warn: { color: 'light-dark({yellow.800}, {yellow.500})' },
  success: { color: 'light-dark({green.700}, {green.500})' }
};

// Aura's outlines and hover colors hardly differ from the page. Here outlines
// reach 3:1, and each step from normal to hovered to pressed is easy to see.
const outline = '{surface.500}';
const primary = {
  hoverBackground: 'light-dark({surface.200}, rgba(255, 255, 255, 0.16))',
  activeBackground: 'light-dark({surface.300}, rgba(255, 255, 255, 0.28))'
};
const secondary = { ...primary, color: 'light-dark({surface.600}, {surface.300})' };
const danger = {
  hoverBackground: 'light-dark({red.100}, color-mix(in srgb, {red.400}, transparent 80%))',
  activeBackground: 'light-dark({red.200}, color-mix(in srgb, {red.400}, transparent 68%))',
  color: 'light-dark({red.700}, {red.300})'
};

// Compat has the sizes of PrimeNG 21. The normal preset is about an eighth smaller.
export const Noir = definePreset(Aura, {
  components: {
    button: {
      root: { secondary: { borderColor: outline, hoverBorderColor: outline } },
      outlined: {
        primary: { ...primary, borderColor: outline },
        secondary: { ...secondary, borderColor: outline },
        danger: { ...danger, borderColor: '{red.500}' }
      },
      text: { primary, secondary, danger }
    },
    inputnumber: {
      button: {
        color: 'light-dark({surface.500}, {surface.400})',
        hoverBackground: 'light-dark({surface.200}, {surface.800})'
      }
    },
    message: statusText,
    toast: statusText,
    toggleswitch: {
      root: { background: outline, hoverBackground: 'light-dark({surface.600}, {surface.400})' },
      handle: { background: '#ffffff', hoverBackground: '#ffffff' }
    },
    togglebutton: {
      // The chosen part of a select button.
      root: { color: 'light-dark({surface.600}, {surface.400})', checkedColor: '{primary.contrast.color}' },
      content: { checkedBackground: '{primary.color}' }
    }
  },
  semantic: {
    focusRing: {
      width: '2px',
      style: 'dashed',
      color: '{primary.color}',
      offset: '1px'
    },
    primary: {
      50: '{zinc.50}',
      100: '{zinc.100}',
      200: '{zinc.200}',
      300: '{zinc.300}',
      400: '{zinc.400}',
      500: '{zinc.500}',
      600: '{zinc.600}',
      700: '{zinc.700}',
      800: '{zinc.800}',
      900: '{zinc.900}',
      950: '{zinc.950}',
      color: 'light-dark({zinc.950}, {zinc.50})',
      contrastColor: 'light-dark(#ffffff, {zinc.950})',
      hoverColor: 'light-dark({zinc.700}, {zinc.300})',
      activeColor: 'light-dark({zinc.600}, {zinc.400})'
    },
    formField: {
      borderColor: outline,
      hoverBorderColor: 'light-dark({surface.600}, {surface.400})',
      iconColor: 'light-dark({surface.500}, {surface.400})'
    },
    highlight: {
      background: 'light-dark({zinc.950}, rgba(250, 250, 250, 0.28))',
      focusBackground: 'light-dark({zinc.700}, rgba(250, 250, 250, 0.36))',
      color: '#ffffff',
      focusColor: '#ffffff'
    }
  }
});

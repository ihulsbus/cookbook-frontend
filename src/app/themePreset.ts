import { definePreset } from "@primeuix/themes";
import Aura from '@primeuix/themes/aura';

// Aura's red, yellow and green text is too pale to read on a light background:
// these shades reach a contrast of at least 4.5:1.
const statusText = {
  error: { color: '{red.700}' },
  warn: { color: '{yellow.800}' },
  success: { color: '{green.700}' }
};

// Aura's outlines and hover colors hardly differ from the page. Here outlines
// reach 3:1, and each step from normal to hovered to pressed is easy to see.
const outline = '{surface.500}';
const neutral = {
  light: { hoverBackground: '{surface.200}', activeBackground: '{surface.300}' },
  dark: { hoverBackground: 'rgba(255, 255, 255, 0.16)', activeBackground: 'rgba(255, 255, 255, 0.28)' }
};
const danger = {
  light: { hoverBackground: '{red.100}', activeBackground: '{red.200}', color: '{red.700}' },
  dark: {
    hoverBackground: 'color-mix(in srgb, {red.400}, transparent 80%)',
    activeBackground: 'color-mix(in srgb, {red.400}, transparent 68%)',
    color: '{red.300}'
  }
};
const secondary = {
  light: { ...neutral.light, color: '{surface.600}' },
  dark: { ...neutral.dark, color: '{surface.300}' }
};
const buttons = {
  light: {
    root: { secondary: { borderColor: outline, hoverBorderColor: outline, hoverBackground: '{surface.200}', activeBackground: '{surface.300}' } },
    outlined: {
      primary: { ...neutral.light, borderColor: outline },
      secondary: { ...secondary.light, borderColor: outline },
      danger: { ...danger.light, borderColor: '{red.500}' }
    },
    text: { primary: neutral.light, secondary: secondary.light, danger: danger.light }
  },
  dark: {
    root: { secondary: { borderColor: outline, hoverBorderColor: outline } },
    outlined: {
      primary: { ...neutral.dark, borderColor: outline },
      secondary: { ...secondary.dark, borderColor: outline },
      danger: { ...danger.dark, borderColor: '{red.500}' }
    },
    text: { primary: neutral.dark, secondary: secondary.dark, danger: danger.dark }
  }
};

// The chosen part of a select button.
const chosen = {
  root: { checkedColor: '{primary.contrast.color}' },
  content: { checkedBackground: '{primary.color}' }
};

export const Noir = definePreset(Aura, {
  components: {
    button: { colorScheme: buttons },
    inputnumber: { colorScheme: { light: { button: { color: '{surface.500}', hoverBackground: '{surface.200}' } } } },
    message: { colorScheme: { light: statusText } },
    toast: { colorScheme: { light: statusText } },
    toggleswitch: {
      colorScheme: {
        light: { root: { background: outline, hoverBackground: '{surface.600}' } },
        dark: {
          root: { background: outline, hoverBackground: '{surface.400}' },
          handle: { background: '#ffffff', hoverBackground: '#ffffff' }
        }
      }
    },
    togglebutton: {
      colorScheme: {
        light: { ...chosen, root: { ...chosen.root, color: '{surface.600}' } },
        dark: chosen
      }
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
      950: '{zinc.950}'
    },
    colorScheme: {
      light: {
        formField: { borderColor: outline, hoverBorderColor: '{surface.600}', iconColor: '{surface.500}' },
        primary: {
          color: '{zinc.950}',
          contrastColor: '#ffffff',
          hoverColor: '{zinc.700}',
          activeColor: '{zinc.600}'
        },
        highlight: {
          background: '{zinc.950}',
          focusBackground: '{zinc.700}',
          color: '#ffffff',
          focusColor: '#ffffff'
        }
      },
      dark: {
        formField: { borderColor: outline, hoverBorderColor: '{surface.400}' },
        primary: {
          color: '{zinc.50}',
          contrastColor: '{zinc.950}',
          hoverColor: '{zinc.300}',
          activeColor: '{zinc.400}'
        },
        highlight: {
          background: 'rgba(250, 250, 250, .28)',
          focusBackground: 'rgba(250, 250, 250, .36)',
          color: '#ffffff',
          focusColor: '#ffffff'
        }
      }
    }
  }
});



import { definePreset } from "@primeuix/themes";
import Aura from '@primeuix/themes/aura';

// Aura's red, yellow and green text is too pale to read on a light background:
// these shades reach a contrast of at least 4.5:1.
const statusText = {
  error: { color: '{red.700}' },
  warn: { color: '{yellow.800}' },
  success: { color: '{green.700}' }
};

export const Noir = definePreset(Aura, {
  components: {
    button: {
      colorScheme: {
        light: {
          outlined: {
            danger: { color: '{red.700}', borderColor: '{red.300}' }
          },
          text: {
            danger: { color: '{red.700}' }
          }
        }
      }
    },
    message: { colorScheme: { light: statusText } },
    toast: { colorScheme: { light: statusText } }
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
        primary: {
          color: '{zinc.950}',
          contrastColor: '#ffffff',
          hoverColor: '{zinc.900}',
          activeColor: '{zinc.800}'
        },
        highlight: {
          background: '{zinc.950}',
          focusBackground: '{zinc.700}',
          color: '#ffffff',
          focusColor: '#ffffff'
        }
      },
      dark: {
        primary: {
          color: '{zinc.50}',
          contrastColor: '{zinc.950}',
          hoverColor: '{zinc.100}',
          activeColor: '{zinc.200}'
        },
        highlight: {
          background: 'rgba(250, 250, 250, .16)',
          focusBackground: 'rgba(250, 250, 250, .24)',
          color: 'rgba(255,255,255,.87)',
          focusColor: 'rgba(255,255,255,.87)'
        }
      }
    }
  }
});



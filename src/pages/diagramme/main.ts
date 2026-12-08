import { mount } from 'svelte';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/instrument-sans/wdth.css';
import './diagramme.css';
import Page from './Page.svelte';

mount(Page, { target: document.getElementById('app')! });

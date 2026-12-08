import { mount } from 'svelte';
import '@fontsource-variable/martian-mono/wdth.css';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import './strasse.css';
import Page from './Page.svelte';

mount(Page, { target: document.getElementById('app')! });

import { mount } from 'svelte';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '../../lib/doc-page.css';
import Page from './Page.svelte';

mount(Page, { target: document.getElementById('app')! });

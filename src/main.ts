// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { mount } from 'svelte'
import './styles/global.css'
import App from './App.svelte'

const app = mount(App, { target: document.getElementById('app')! })
export default app

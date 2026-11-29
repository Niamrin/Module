import { createApp } from 'vue';
import App from './App.vue';
import CourseGuide from './components/CourseGuide.vue';
import './style.css';
createApp(new URLSearchParams(location.search).has('guide') ? CourseGuide : App).mount('#app');

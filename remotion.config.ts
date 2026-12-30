import { Config } from '@remotion/cli/config';
Config.setChromiumOpenGlRenderer(process.platform === 'linux' ? 'swangle' : 'angle');
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);

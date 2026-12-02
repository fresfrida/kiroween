/**
 * App shell.
 *
 * For the throwaway clickable preview this renders {@link ProtoApp}: a journal
 * box, a 1-5 intensity selector and a canned story playing beat by beat beside
 * a simple school map. The real journal/map/playback UI lands on later feature
 * branches and will replace the proto import.
 */
import { ProtoApp } from './proto/ProtoApp';
import './proto/proto.css';

export function App() {
  return <ProtoApp />;
}

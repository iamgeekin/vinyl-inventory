import { Link, Navigate, useParams } from 'react-router-dom';
import { useFriends } from '../friends/FriendsContext';

/** Where a friend's link arrives: it opens the Friends side of the wishlist, on the sheet that adds the list. */
export function Follow() {
  const { code } = useParams();
  const { available } = useFriends();
  if (!available) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>This copy of the app cannot follow wishlists</h2>
          <p className="muted">Following a friend’s wishlist needs the app to be set up with a database. See the project README.</p>
          <Link className="button primary" to="/">Back to the shelf</Link>
        </div>
      </div>
    );
  }
  return <Navigate to={`/wishlist?view=friends&add=${encodeURIComponent(code ?? '')}`} replace />;
}

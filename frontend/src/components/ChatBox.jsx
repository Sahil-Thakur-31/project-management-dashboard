import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';

export default function ChatBox({ projectId, currentUser }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [currentUserData, setCurrentUserData] = useState(null);
  const boxRef = useRef();

  const currentUserId = currentUser?.user?.id || currentUser?.id;

  useEffect(() => {
    // Fetch current user data
    supabase
      .from('users')
      .select('id, full_name, profile_image_url')
      .eq('id', currentUserId)
      .single()
      .then(({ data }) => setCurrentUserData(data))
      .catch(console.error);
  }, [currentUserId]);

  useEffect(() => {
    fetchMessages();

    // Real-time subscription for new messages
    const subscription = supabase
      .channel(`messages:project=${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `project_id=eq.${projectId}`,
        },
        payload => {
          const newMessage = payload.new;
          fetchUserAndAddMessage(newMessage);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(subscription);
  }, [projectId]);

  const fetchMessages = async () => {
    try {
      const { data: msgs, error } = await supabase
        .from('messages')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      if (error) throw error;

      const senderIds = [...new Set(msgs.map(m => m.sender_id))];
      const { data: users } = await supabase
        .from('users')
        .select('id, full_name, profile_image_url')
        .in('id', senderIds);

      const msgsWithSender = msgs.map(m => ({
        ...m,
        sender: users.find(u => u.id === m.sender_id) || null
      }));

      setMessages(msgsWithSender);
      scrollToBottom();
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUserAndAddMessage = async (msg) => {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id, full_name, profile_image_url')
        .eq('id', msg.sender_id)
        .single();

      setMessages(prev => [...prev, { ...msg, sender: user }]);
      scrollToBottom();
    } catch (err) {
      console.error(err);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;

    try {
      await supabase.from('messages').insert([{
        project_id: projectId,
        sender_id: currentUserId,
        content: text,
      }]);
      setText('');
    } catch (err) {
      console.error(err);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }, 50);
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  let lastDate = null;

  return (
    <div className="flex flex-col h-full bg-white rounded shadow p-2">
      <div ref={boxRef} className="flex-1 overflow-y-auto px-1 space-y-1 mb-1">
        {messages.length === 0 && (
          <div className="text-gray-400 text-xs text-center mt-2">No messages yet</div>
        )}
        {messages.map((m, index) => {
          const isCurrentUser = m.sender_id === currentUserId;
          const avatar = isCurrentUser ? currentUserData?.profile_image_url : m.sender?.profile_image_url;

          const messageDate = formatDate(m.created_at);
          const showDateSeparator = lastDate !== messageDate;
          lastDate = messageDate;

          return (
            <React.Fragment key={m.id}>
              {showDateSeparator && (
                <div className="text-center text-gray-400 text-[10px] my-1">{messageDate}</div>
              )}
              <div className={`flex items-start gap-1 ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                {!isCurrentUser && avatar && (
                  <img src={avatar} alt={m.sender?.full_name || 'Unknown'} className="w-6 h-6 rounded-full object-cover mt-0.5" />
                )}
                <div className={`max-w-[75%] p-1.5 rounded-lg text-xs leading-tight ${isCurrentUser ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-gray-200 text-gray-800 rounded-bl-none'}`}>
                  {!isCurrentUser && <div className="font-semibold mb-0.5">{m.sender?.full_name || 'Unknown'}</div>}
                  <div>{m.content}</div>
                  <div className="text-gray-400 text-[9px] mt-0.5 text-right">{formatTime(m.created_at)}</div>
                </div>
                {isCurrentUser && avatar && (
                  <img src={avatar} alt={currentUserData?.full_name} className="w-6 h-6 rounded-full object-cover mt-0.5" />
                )}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      <form onSubmit={sendMessage} className="flex gap-1 mt-1">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
        />
        <button type="submit" className="px-2 py-1 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700">
          Send
        </button>
      </form>
    </div>
  );
}

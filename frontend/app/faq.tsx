import { useEffect, useState } from 'react';
import { View, ScrollView, Text, TouchableOpacity, StyleSheet, Image, Button, TextInput, Linking} from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import * as documentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';

export default function FAQScreen() {
  const router = useRouter(); 
  const [faqData, setFaqData] = useState<any[]>([]);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [openQuestionId, setOpenQuestionId] = useState<number | null>(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const [selectedGroup, setSelectedGroup] = useState('');
  const [newGroupTitle, setNewGroupTitle] = useState('');

  const [editId, setEditId] = useState<number | null>(null);

  const [mediaUrl, setMediaUrl] = useState('');

  useEffect(() => {
    fetchFaqs();
  }, []);

  const fetchFaqs = async () => {
    const token = await AsyncStorage.getItem('token');

    const res = await fetch('http://localhost:3000/faq', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();

    setFaqData(data);

    if (data.length > 0) {
      setActiveGroup(data[0].title);
      setOpenQuestionId(data[0].id);
    }
  };

  const handleLogout = async () => {
  await AsyncStorage.removeItem('token');
  router.push('/'); 
};

  // group data
  const grouped = faqData.reduce((acc: any, item: any) => {
    if (!acc[item.title]) acc[item.title] = [];
    acc[item.title].push(item);
    return acc;
  }, {});

  const groupTitles = Object.keys(grouped);

  // ADD FAQ
const addFaq = async () => {
  const token = await AsyncStorage.getItem('token');

  const finalGroup = newGroupTitle || selectedGroup;

  if (!finalGroup || !question || !answer) {
    alert('Please fill all fields');
    return;
  }

  try {
    const res = await fetch('http://localhost:3000/faq/add', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        group_title: finalGroup,
        question,
        answer,
        media_url: mediaUrl,
      }),
    });

    const data = await res.json();

    if (data.success) {
      alert('FAQ added');

      setQuestion('');
      setAnswer('');
      setSelectedGroup('');
      setNewGroupTitle('');
      setMediaUrl('');

      fetchFaqs();
    } else {
      alert(data.message);
    }
  } catch (err) {
    console.log(err);
  }
};
    
    // Delete FAQ
   const deleteFaq = async (id: number) => {
  const token = await AsyncStorage.getItem('token');

  try {
    const res = await fetch(
      `http://localhost:3000/faq/delete/${id}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await res.json();

    if (data.success) {
      alert('Deleted');
      fetchFaqs();
    } else {
      alert(data.message);
    }
  } catch (err) {
    console.log(err);
  }
};

// Update FAQ
const updateFaq = async () => {
  const token = await AsyncStorage.getItem('token');

  if (!editId) return;

  const finalGroup = newGroupTitle || selectedGroup;

  try {
    const res = await fetch(
      `http://localhost:3000/faq/update/${editId}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          group_title: finalGroup,
          question,
          answer,
          media_url: mediaUrl,
        }),
      }
    );

    const data = await res.json();

    if (data.success) {
      alert('Updated');

      setEditId(null);
      setQuestion('');
      setAnswer('');
      setSelectedGroup('');
      setNewGroupTitle('');
      setMediaUrl('');

      fetchFaqs();
    } else {
      alert(data.message);
    }
  } catch (err) {
    console.log(err);
  }
};

// Media Upload
const pickAndUpload = async () => {
  const result: any = await documentPicker.getDocumentAsync({});

  if (result.canceled) return;

  const file = result.assets[0];

  const formData = new FormData();

  const response = await fetch(file.uri);
  const blob = await response.blob();

  formData.append('file', blob, file.name);

  const token = await AsyncStorage.getItem('token');

  try {
    const res = await fetch('http://localhost:3000/faq/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    const data = await res.json();

    setMediaUrl(data.path);
    alert('Uploaded');
  } catch (err) {
    console.log(err);
  }
};

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 50 }}>

      <TouchableOpacity
        onPress={handleLogout}
        style={{
          backgroundColor: '#dc3545',
          padding: 8,
          borderRadius: 5,
          alignSelf: 'flex-end',
          marginBottom: 10,
        }}
      >
        <Text style={{ color: '#fff' }}>Logout</Text>
      </TouchableOpacity>

      {/* ADD FAQ FORM */}
      <Text style={{ fontWeight: 'bold', marginBottom: 10 }}>Add FAQ :-</Text>

      <Text style={{ marginTop: 10 }}>Select Existing Group</Text>

      <RNPickerSelect
        onValueChange={(value) => setSelectedGroup(value)}
        items={groupTitles.map((g) => ({
          label: g,
          value: g,
        }))}
        placeholder={{ label: 'Select a group...', value: null }}
        style={{
          inputIOS: {
            borderWidth: 1,
            padding: 10,
            marginBottom: 10,
            borderRadius: 5,
          },
          inputAndroid: {
            borderWidth: 1,
            padding: 10,
            marginBottom: 10,
            borderRadius: 5,
          },
        }}
      />

      <TextInput
        placeholder="Or enter new group title"
        value={newGroupTitle}
        onChangeText={setNewGroupTitle}
        style={styles.input}
      />

      <TextInput
        placeholder="Question"
        value={question}
        onChangeText={setQuestion}
        style={styles.input}
      />

      <TextInput
        placeholder="Answer"
        value={answer}
        onChangeText={setAnswer}
        style={styles.textArea}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />

      <TouchableOpacity style={styles.smallBtn} onPress={pickAndUpload}>
      <Text style={styles.btnText}>Upload Media</Text>
      </TouchableOpacity>
      {mediaUrl ? <Text style={{ marginTop: 5 }}>Uploaded: {mediaUrl}</Text> : null}

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={editId ? updateFaq : addFaq}
      >
        <Text style={styles.btnText}>
          {editId ? 'Update FAQ' : 'Add FAQ'}
        </Text>
      </TouchableOpacity>

      {/* FAQ LIST */}
            <Text style={{ fontWeight: 'bold', marginTop: 20 }}>FAQs List :-</Text>

      {Object.keys(grouped).map((group) => (
        <View key={group}>
          <TouchableOpacity
            style={styles.tab}
            onPress={() => {
              setActiveGroup(group);
              setOpenQuestionId(grouped[group][0]?.id);
            }}
          >
            <Text style={styles.tabText}>{group}</Text>
          </TouchableOpacity>

          {activeGroup === group &&
            grouped[group].map((faq: any) => (
              <View key={faq.id} style={styles.faqItem}>
                <TouchableOpacity
                  onPress={() =>
                    setOpenQuestionId(
                      openQuestionId === faq.id ? null : faq.id
                    )
                  }
                >
                  <Text style={styles.question}>{faq.question}</Text>
                </TouchableOpacity>

                {openQuestionId === faq.id && (
                  <View>
                    <Text style={styles.answer}>{faq.answer}</Text>

                    {faq.media_url && (() => {
                      const url = `http://localhost:3000${faq.media_url}`;
                      const isImage = /\.(jpe?g|png|gif)$/i.test(faq.media_url);
                      const isVideo = /\.(mp4|mov|webm)$/i.test(faq.media_url);
                      const isPdf = /\.pdf$/i.test(faq.media_url);

                      return (
                        <>
                          {isImage && (
                            <Image source={{ uri: url }} style={styles.image} resizeMode="contain" />
                          )}
                          {isVideo && (
                            <Video
                              source={{ uri: url }}
                              style={styles.video}
                              useNativeControls
                              resizeMode={ResizeMode.CONTAIN}
                            />
                          )}
                        {isPdf && (() => {
                      const rawName = faq.media_url.split('/').pop() || 'PDF File';
                      const fileName = rawName.replace(/^\d+-/, '');
                      return (
                        <TouchableOpacity onPress={() => Linking.openURL(url)} style={styles.pdfContainer}>
                          <Ionicons name="document" size={40} color="#FF0000" />
                          <Text style={styles.pdfText}>{fileName}</Text>
                        </TouchableOpacity>
                      );
                    })()}
                          {!isImage && !isVideo && !isPdf && (
                            <TouchableOpacity onPress={() => Linking.openURL(url)}>
                              <Text>View uploaded file</Text>
                            </TouchableOpacity>
                          )}
                        </>
                      );
                    })()}
                    <View style={styles.buttonRow}>

                      <TouchableOpacity
                        onPress={() => deleteFaq(faq.id)}
                        style={styles.deleteBtn}
                      >
                        <Text style={styles.btnText}>Delete</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => {
                          setEditId(faq.id);
                          setQuestion(faq.question);
                          setAnswer(faq.answer);
                          setSelectedGroup(faq.title);
                          setNewGroupTitle('');
                        }}
                        style={styles.editBtn}
                      >
                        <Text style={styles.btnText}>Edit</Text>
                      </TouchableOpacity>

                    </View>

                  </View>
                )}
              </View>
            ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#fff',
  },
  tab: {
    backgroundColor: '#ddd',
    padding: 10,
    marginTop: 10,
  },
  tabText: {
    fontWeight: 'bold',
  },
  faqItem: {
    padding: 10,
    borderBottomWidth: 1,
  },
  question: {
    fontWeight: 'bold',
  },
  answer: {
    marginTop: 5,
  },
  textArea: {
  borderWidth: 1,
  padding: 10,
  marginBottom: 10,
  borderRadius: 5,
  height: 120,
  textAlignVertical: 'top',
  },

  image: {
    width: 200,
    height: 150,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    padding: 10,
    marginBottom: 10,
    borderRadius: 5,
  },

  video: {
  width: 200,
  height: 150,
  marginTop: 10,
  },

  pdfContainer: {
  flexDirection: 'row',
  alignItems: 'center',
  padding: 10,
  backgroundColor: '#f8f9fa',
  borderRadius: 8,
  marginTop: 10,
  borderWidth: 1,
  borderColor: '#dee2e6',
  alignSelf: 'flex-start',
  width: 150,
  minHeight: 70,
  },

  pdfText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#333',
    flexShrink: 1,
  },

  buttonRow: {
  flexDirection: 'row',
  marginTop: 10,
  gap: 10,
  },

  deleteBtn: {
    backgroundColor: '#dc3545',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 5,
  },

  editBtn: {
    backgroundColor: '#ffc107',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 5,
  },

  btnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  smallBtn: {
  backgroundColor: '#6c757d',
  paddingVertical: 6,
  paddingHorizontal: 12,
  borderRadius: 5,
  alignSelf: 'flex-start',
  marginBottom: 10,
},

primaryBtn: {
  backgroundColor: '#007bff',
  paddingVertical: 10,
  borderRadius: 6,
  alignItems: 'center',
  marginTop: 10,
},

});